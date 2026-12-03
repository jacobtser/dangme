import hashlib
import uuid
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_session
from app.models import AuditLog, Job, JobStatus, User
from app.worker.tasks import ping

router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: str
    status: JobStatus
    result: dict[str, Any] | None
    error: str | None
    created_at: datetime
    finished_at: datetime | None


@router.post("/ping", response_model=JobOut, status_code=202, operation_id="createPingJob")
def create_ping_job(
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> Job:
    """Enqueue a smoke-test job. Same Idempotency-Key -> same job, no duplicate work."""
    scope = str(user.id) if user else "anon"
    key = idempotency_key or f"ping:{uuid.uuid4()}"
    scoped_key = f"{scope}:{key}"
    if len(scoped_key) > 128:
        scoped_key = "h:" + hashlib.sha256(scoped_key.encode("utf-8")).hexdigest()
    stmt = select(Job).where(Job.idempotency_key == scoped_key)
    if user is not None:
        stmt = stmt.where(Job.owner_id == user.id)
    existing = session.scalar(stmt)
    if existing:
        return existing

    job = Job(
        kind="system.ping",
        idempotency_key=scoped_key,
        payload={},
        owner_id=user.id if user else None,
    )
    session.add(job)
    session.flush()
    actor = user.clerk_sub if user else "anonymous"
    session.add(AuditLog(actor=actor, action="job.create", entity="jobs", entity_id=job.id))
    session.commit()

    ping.delay(str(job.id))
    session.refresh(job)
    return job


@router.get("/{job_id}", response_model=JobOut, operation_id="getJob")
def get_job(
    job_id: uuid.UUID,
    session: Annotated[Session, Depends(get_session)],
    user: Annotated[User | None, Depends(get_current_user)],
) -> Job:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    if user is not None and job.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
