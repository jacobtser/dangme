"""Celery app. Long-running work goes here, never in request handlers.

Without REDIS_URL (local dev) tasks run eagerly in-process so the stack works with no broker.
"""

from celery import Celery

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "dangme",
    broker=settings.redis_url or "memory://",
    include=["app.worker.tasks"],
)
celery_app.conf.update(
    task_always_eager=settings.celery_eager,
    task_ignore_result=True,  # results live in the `jobs` table
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_default_queue="default",
)

# Retry policy (INTEGRATION_REGISTER.md §7): base 1s, x2, max 5 attempts, cap 60s, jitter.
RETRY_POLICY = {
    "autoretry_for": (ConnectionError, TimeoutError),
    "max_retries": 5,
    "retry_backoff": 1,
    "retry_backoff_max": 60,
    "retry_jitter": True,
}
