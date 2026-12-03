"""Translation corrections: users submit, an allow-listed approver reviews.

Approved rows are the effective overrides. The translation layer can read them with
`/corrections/resolve` before calling a model, so a verified translation wins immediately.
"""

import hashlib
import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.core.auth import (
    get_current_user,
    is_correction_approver,
    require_correction_approver,
    require_user,
)
from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.models import AuditLog, CorrectionStatus, TranslationCorrection, User

router = APIRouter(prefix="/corrections", tags=["corrections"])

Direction = Literal["en2dag", "dag2en"]


class CorrectionCreate(BaseModel):
    direction: Direction
    source_text: str = Field(min_length=1, max_length=8000)
    proposed_text: str = Field(min_length=1, max_length=8000)
    submitter_note: str | None = Field(default=None, max_length=1000)


class CorrectionReview(BaseModel):
    note: str | None = Field(default=None, max_length=1000)


class CorrectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    direction: str
    source_text: str
    proposed_text: str
    status: CorrectionStatus
    submitter_note: str | None
    submitter_id: uuid.UUID
    reviewer_id: uuid.UUID | None
    review_note: str | None
    created_at: datetime
    reviewed_at: datetime | None


class CorrectionListOut(BaseModel):
    items: list[CorrectionOut]
    total: int


def _actor(user: User) -> str:
    return user.clerk_sub or str(user.id)


def _source_hash(text: str) -> str:
    return hashlib.sha256(text.strip().encode("utf-8")).hexdigest()


def _scoped_key(user_id: uuid.UUID, key: str) -> str:
    scoped = f"{user_id}:{key}"
    if len(scoped) <= 128:
        return scoped
    return "h:" + hashlib.sha256(scoped.encode("utf-8")).hexdigest()


def _filtered_statement(
    status: CorrectionStatus | None,
    direction: Direction | None,
    submitter_id: uuid.UUID | None,
) -> Select[TranslationCorrection]:
    stmt = select(TranslationCorrection)
    if submitter_id is not None:
        stmt = stmt.where(TranslationCorrection.submitter_id == submitter_id)
    if status is not None:
        stmt = stmt.where(TranslationCorrection.status == status)
    if direction is not None:
        stmt = stmt.where(TranslationCorrection.direction == direction)
    return stmt


@router.get(
    "/effective",
    response_model=list[CorrectionOut],
    operation_id="listEffectiveTranslationCorrections",
)
def list_effective_corrections(
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
    direction: Annotated[Direction | None, Query()] = None,
) -> list[TranslationCorrection]:
    """Approved overrides for the translation layer, newest first."""
    require_user(user)
    stmt = select(TranslationCorrection).where(
        TranslationCorrection.status == CorrectionStatus.approved
    )
    if direction is not None:
        stmt = stmt.where(TranslationCorrection.direction == direction)
    return list(session.scalars(stmt.order_by(TranslationCorrection.updated_at.desc())).all())


@router.get(
    "/resolve", response_model=CorrectionOut | None, operation_id="resolveTranslationCorrection"
)
def resolve_correction(
    direction: Annotated[Direction, Query()],
    source: Annotated[str, Query(min_length=1, max_length=8000)],
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
) -> TranslationCorrection | None:
    """Return the approved override for one source string, or null if there is none."""
    require_user(user)
    return session.scalar(
        select(TranslationCorrection)
        .where(
            TranslationCorrection.status == CorrectionStatus.approved,
            TranslationCorrection.direction == direction,
            TranslationCorrection.source_hash == _source_hash(source),
        )
        .order_by(TranslationCorrection.updated_at.desc())
    )


@router.post(
    "", response_model=CorrectionOut, status_code=201, operation_id="submitTranslationCorrection"
)
def submit_correction(
    payload: CorrectionCreate,
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> TranslationCorrection:
    """Submit a proposed translation. It stays pending until an approver reviews it."""
    current = require_user(user)
    key = _scoped_key(current.id, idempotency_key or f"auto:{uuid.uuid4()}")
    existing = session.scalar(
        select(TranslationCorrection).where(TranslationCorrection.idempotency_key == key)
    )
    if existing is not None:
        return existing

    row = TranslationCorrection(
        direction=payload.direction,
        source_text=payload.source_text.strip(),
        source_hash=_source_hash(payload.source_text),
        proposed_text=payload.proposed_text.strip(),
        submitter_note=payload.submitter_note,
        status=CorrectionStatus.pending,
        idempotency_key=key,
        submitter_id=current.id,
    )
    session.add(row)
    session.flush()
    session.add(
        AuditLog(
            actor=_actor(current),
            action="correction.submit",
            entity="translation_corrections",
            entity_id=row.id,
            detail={"direction": row.direction},
        )
    )
    session.commit()
    session.refresh(row)
    return row


@router.get("", response_model=CorrectionListOut, operation_id="listTranslationCorrections")
def list_corrections(
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
    status: Annotated[CorrectionStatus | None, Query()] = None,
    direction: Annotated[Direction | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> CorrectionListOut:
    """Approvers see every submission; other users see only their own."""
    current = require_user(user)
    submitter_id = None if is_correction_approver(current, settings) else current.id
    stmt = _filtered_statement(status, direction, submitter_id)
    total = int(session.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    rows = session.scalars(
        stmt.order_by(TranslationCorrection.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return CorrectionListOut(items=list(rows), total=total)


def _review_correction(
    correction_id: uuid.UUID,
    status: CorrectionStatus,
    note: str | None,
    session: Session,
    reviewer: User,
    action: str,
) -> TranslationCorrection:
    row = session.get(TranslationCorrection, correction_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Correction not found")
    if row.status != CorrectionStatus.pending:
        raise HTTPException(status_code=409, detail="Correction was already reviewed")
    row.status = status
    row.reviewer_id = reviewer.id
    row.reviewed_at = datetime.now(UTC)
    row.review_note = note
    session.add(
        AuditLog(
            actor=_actor(reviewer),
            action=action,
            entity="translation_corrections",
            entity_id=row.id,
            detail={"status": status.value, "direction": row.direction},
        )
    )
    session.commit()
    session.refresh(row)
    return row


@router.post(
    "/{correction_id}/approve",
    response_model=CorrectionOut,
    operation_id="approveTranslationCorrection",
)
def approve_correction(
    correction_id: uuid.UUID,
    payload: CorrectionReview,
    session: Annotated[Session, Depends(get_session)],
    reviewer: Annotated[User, Depends(require_correction_approver)],
) -> TranslationCorrection:
    """Approve a pending correction; it becomes an effective override."""
    return _review_correction(
        correction_id,
        CorrectionStatus.approved,
        payload.note,
        session,
        reviewer,
        "correction.approve",
    )


@router.post(
    "/{correction_id}/reject",
    response_model=CorrectionOut,
    operation_id="rejectTranslationCorrection",
)
def reject_correction(
    correction_id: uuid.UUID,
    payload: CorrectionReview,
    session: Annotated[Session, Depends(get_session)],
    reviewer: Annotated[User, Depends(require_correction_approver)],
) -> TranslationCorrection:
    """Reject a pending correction; it is never served as an override."""
    return _review_correction(
        correction_id,
        CorrectionStatus.rejected,
        payload.note,
        session,
        reviewer,
        "correction.reject",
    )
