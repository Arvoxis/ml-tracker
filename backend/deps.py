"""Shared FastAPI dependencies.

get_current_user is the keystone: the single gate every protected endpoint
reuses via `Depends(get_current_user)`. It

  1. pulls the Bearer token off the Authorization header,
  2. verifies its signature,
  3. returns a small CurrentUser carrying the id, email, and the raw token.

Supabase can sign user JWTs two ways:
  * ES256 / RS256 (asymmetric)  — the modern default. Verified against the
    project's PUBLIC keys, fetched from the JWKS endpoint. THIS project uses
    ES256.
  * HS256 (symmetric, legacy)   — verified with the shared JWT secret.

We detect the algorithm from the token header and verify accordingly, so it
works either way. The raw token is kept on CurrentUser so an endpoint can build
a user-scoped Supabase client (db.get_user_client) and let RLS enforce access.
"""
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from pydantic import BaseModel

from config import settings

_bearer = HTTPBearer(auto_error=True)


class CurrentUser(BaseModel):
    id: str            # the user's UUID (JWT "sub" claim) — matches users.id
    email: str | None = None
    token: str         # raw JWT, for building a user-scoped Supabase client


@lru_cache
def _jwks_client() -> PyJWKClient:
    # Supabase publishes its signing public keys here. PyJWKClient fetches and
    # caches them, and picks the right key per token using the header "kid".
    return PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json")


def _signing_key(token: str, attempts: int = 3):
    """Fetch the JWKS public key, retrying on transient failures. The first
    fetch after a cold start occasionally blips on the network; retrying with a
    fresh client self-heals it instead of 401-ing a valid token."""
    last_exc = None
    for _ in range(attempts):
        try:
            return _jwks_client().get_signing_key_from_jwt(token).key
        except Exception as exc:  # network / JWKS fetch failure
            last_exc = exc
            _jwks_client.cache_clear()  # force a fresh client + refetch
    raise last_exc


# Tolerate small clock skew between this machine and Supabase's servers, so a
# token whose iat is a few seconds "in the future" isn't wrongly rejected.
_LEEWAY = 60


def _verify(token: str) -> dict:
    alg = jwt.get_unverified_header(token).get("alg", "")
    if alg.startswith(("ES", "RS")):
        # Asymmetric: verify against the public key from JWKS (with retry).
        return jwt.decode(
            token,
            _signing_key(token),
            algorithms=[alg],
            audience="authenticated",
            leeway=_LEEWAY,
        )
    # Symmetric legacy: verify with the shared secret.
    return jwt.decode(
        token,
        settings.supabase_jwt_secret,
        algorithms=["HS256"],
        audience="authenticated",
        leeway=_LEEWAY,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> CurrentUser:
    token = credentials.credentials
    try:
        payload = _verify(token)
    except Exception as exc:  # invalid signature, expired, wrong audience, etc.
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from exc

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token is missing a subject (sub) claim",
        )

    return CurrentUser(id=user_id, email=payload.get("email"), token=token)
