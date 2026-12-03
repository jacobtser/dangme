from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_session

router = APIRouter(tags=["health"])


class Health(BaseModel):
    status: str
    version: str
    environment: str


class DbHealth(BaseModel):
    status: str
    pgvector: bool


@router.get("/health", operation_id="getHealth")
def health() -> Health:
    s = get_settings()
    return Health(status="ok", version=s.version, environment=s.environment)


@router.get("/health/db", operation_id="getDbHealth")
def db_health(session: Annotated[Session, Depends(get_session)]) -> DbHealth:
    has_vector = session.execute(
        text("select exists(select 1 from pg_extension where extname = 'vector')")
    ).scalar_one()
    return DbHealth(status="ok", pgvector=bool(has_vector))
