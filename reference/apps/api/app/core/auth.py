"""Clerk JWT verification and current-user resolution.

When CLERK_JWKS_URL is configured, requests must carry a valid Bearer token.
The token's `sub` claim is mapped to a local `users` row (created on first sight).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.models import User

log = logging.getLogger(__name__)

_jwks_client: PyJWKClient | None = None
_jwks_url: str | None = None


def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    global _jwks_client, _jwks_url
    if _jwks_client is None or _jwks_url != jwks_url:
        # cache_keys=True would keep revoked keys until LRU eviction; rely on JWKS set lifespan.
        _jwks_client = PyJWKClient(jwks_url, cache_keys=False, lifespan=300)
        _jwks_url = jwks_url
    return _jwks_client


@dataclass(frozen=True)
class AuthClaims:
    sub: str
    email: str | None = None
    name: str | None = None


def _bearer_token(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing bearer token")
    return token


def verify_clerk_token(token: str, settings: Settings) -> AuthClaims:
    if not settings.clerk_jwks_url:
        raise HTTPException(status_code=503, detail="Auth is not configured")
    try:
        signing_key = _get_jwks_client(settings.clerk_jwks_url).get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=settings.clerk_issuer or None,
            options={"verify_aud": False},  # type: ignore[arg-type,unused-ignore]
        )
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001 - never leak token/verification details
        log.warning("clerk token verification failed: %s", type(exc).__name__)
        raise HTTPException(status_code=401, detail="Invalid token") from exc

    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub:
        raise HTTPException(status_code=401, detail="Invalid token")
    email = payload.get("email")
    name = payload.get("name") or payload.get("username")
    return AuthClaims(
        sub=sub,
        email=email if isinstance(email, str) else None,
        name=name if isinstance(name, str) else None,
    )


def get_current_claims(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthClaims | None:
    """Return claims when auth is enabled; None when auth is disabled (local/test)."""
    if not settings.auth_enabled:
        return None
    return verify_clerk_token(_bearer_token(authorization), settings)


def get_current_user(
    claims: Annotated[AuthClaims | None, Depends(get_current_claims)],
    session: Annotated[Session, Depends(get_session)],
) -> User | None:
    """Resolve/create local User for the authenticated Clerk subject.

    Returns None only when auth is disabled (local/test mode).
    """
    if claims is None:
        return None
    user = session.scalar(select(User).where(User.clerk_sub == claims.sub))
    created = False
    if user is None:
        try:
            with session.begin_nested():
                user = User(clerk_sub=claims.sub, email=claims.email, display_name=claims.name)
                session.add(user)
                session.flush()
                created = True
        except IntegrityError:
            user = session.scalar(select(User).where(User.clerk_sub == claims.sub))
        if user is None:
            raise HTTPException(status_code=500, detail="User resolution failed")
    changed = False
    if claims.email and user.email != claims.email:
        user.email = claims.email
        changed = True
    if claims.name and user.display_name != claims.name:
        user.display_name = claims.name
        changed = True
    if created or changed:
        session.commit()
        session.refresh(user)
    return user


def require_user(user: Annotated[User | None, Depends(get_current_user)]) -> User:
    """Require an authenticated user. Use on endpoints that must be scoped to a user."""
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user


def is_correction_approver(user: User, settings: Settings) -> bool:
    """Deny by default: an empty approver list means nobody may approve."""
    allowed = settings.correction_approver_keys
    if not allowed:
        return False
    identities = {user.clerk_sub.casefold(), (user.email or "").casefold()}
    return bool(identities & allowed)


def require_correction_approver(
    user: Annotated[User | None, Depends(get_current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> User:
    """Only an explicitly allow-listed account may moderate corrections."""
    current = require_user(user)
    if not is_correction_approver(current, settings):
        raise HTTPException(status_code=403, detail="Correction approval is not allowed")
    return current
