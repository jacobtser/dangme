"""Import every model here so Alembic autogenerate sees it."""

from app.models.audit import AuditLog
from app.models.correction import CorrectionStatus, TranslationCorrection
from app.models.job import Job, JobStatus
from app.models.translation import Translation
from app.models.user import User

__all__ = [
    "AuditLog",
    "CorrectionStatus",
    "Job",
    "JobStatus",
    "Translation",
    "TranslationCorrection",
    "User",
]
