import uuid

import uuid_utils


def uuid7() -> uuid.UUID:
    """Time-ordered UUIDv7 primary keys (DATABASE.md convention)."""
    return uuid.UUID(str(uuid_utils.uuid7()))
