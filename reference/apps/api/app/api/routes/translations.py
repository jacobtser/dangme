"""Authenticated translation endpoints for the new stack.

Dangme output is model-generated; correctness must be reviewed by humans.
"""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_user
from app.db.session import get_session
from app.models import AuditLog, Translation, User
from app.services.translation import get_translation_service

router = APIRouter(prefix="/translations", tags=["translations"])

Direction = Literal["en2dag"]


class TranslationRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    direction: Direction = "en2dag"


class TranslationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    direction: str
    source_text: str
    translated_text: str
    provider: str
    model_id: str | None
    created_at: datetime


class TranslationListOut(BaseModel):
    items: list[TranslationOut]
    total: int


@router.post("", response_model=TranslationOut, status_code=201, operation_id="createTranslation")
def create_translation(
    payload: TranslationRequest,
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
) -> Translation:
    current = require_user(user)
    service = get_translation_service()
    result = service.translate(payload.text, direction=payload.direction)
    row = Translation(
        owner_id=current.id,
        direction=payload.direction,
        source_text=payload.text.strip(),
        translated_text=str(result.get("translation") or ""),
        provider=str(result.get("provider") or "unknown"),
        model_id=result.get("model_id") if isinstance(result.get("model_id"), str) else None,
    )
    session.add(row)
    session.flush()
    session.add(
        AuditLog(
            actor=current.clerk_sub or str(current.id),
            action="translation.create",
            entity="translations",
            entity_id=row.id,
            detail={"direction": row.direction, "provider": row.provider},
        )
    )
    session.commit()
    session.refresh(row)
    return row


@router.get("", response_model=TranslationListOut, operation_id="listTranslations")
def list_translations(
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TranslationListOut:
    current = require_user(user)
    stmt = select(Translation).where(Translation.owner_id == current.id)
    total = int(session.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    rows = session.scalars(
        stmt.order_by(Translation.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return TranslationListOut(items=list(rows), total=total)
