"""Import every model here so Alembic autogenerate sees it."""

from app.models.audit import AuditLog
from app.models.job import Job, JobStatus

__all__ = ["AuditLog", "Job", "JobStatus"]
