import uuid
from datetime import UTC, datetime

from app.db.session import SessionLocal
from app.models import Job, JobStatus
from app.worker.celery_app import RETRY_POLICY, celery_app


@celery_app.task(name="system.ping", **RETRY_POLICY)  # type: ignore[untyped-decorator]
def ping(job_id: str) -> str:
    """Smoke-test task: proves the API -> queue -> worker -> DB round trip."""
    with SessionLocal() as session:
        job = session.get(Job, uuid.UUID(job_id))
        if job is None:
            return "missing"
        job.status = JobStatus.running
        job.attempts += 1
        session.commit()

        job.result = {"pong": True, "worker_time": datetime.now(UTC).isoformat()}
        job.status = JobStatus.succeeded
        job.finished_at = datetime.now(UTC)
        session.commit()
        return job.status.value
