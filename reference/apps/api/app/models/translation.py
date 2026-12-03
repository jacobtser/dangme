"""Per-user translation history.

Stores the source/translated text and provider metadata. Dangme text is stored as
user/model output only; correctness is reviewed by humans, not asserted by the system.
"""

import uuid

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, IdMixin, TimestampMixin


class Translation(IdMixin, TimestampMixin, Base):
    __tablename__ = "translations"

    owner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    direction: Mapped[str] = mapped_column(String(16), index=True)
    source_text: Mapped[str] = mapped_column(Text)
    translated_text: Mapped[str] = mapped_column(Text)
    provider: Mapped[str] = mapped_column(String(32), default="rules")
    model_id: Mapped[str | None] = mapped_column(String(256))
