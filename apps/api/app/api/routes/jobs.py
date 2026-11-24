import uuid
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_session
from app.models import AuditLog, Job, JobStatus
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
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> Job:
    """Enqueue a smoke-test job. Same Idempotency-Key -> same job, no duplicate work."""
    key = idempotency_key or f"ping:{uuid.uuid4()}"
    existing = session.scalar(select(Job).where(Job.idempotency_key == key))
    if existing:
        return existing

    job = Job(kind="system.ping", idempotency_key=key, payload={})
    session.add(job)
    session.flush()
    session.add(AuditLog(actor="anonymous", action="job.create", entity="jobs", entity_id=job.id))
    session.commit()

    ping.delay(str(job.id))
    session.refresh(job)
    return job


@router.get("/{job_id}", response_model=JobOut, operation_id="getJob")
def get_job(job_id: uuid.UUID, session: Annotated[Session, Depends(get_session)]) -> Job:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
