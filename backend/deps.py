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


def _verify(token: str) -> dict:
    alg = jwt.get_unverified_header(token).get("alg", "")
    if alg.startswith(("ES", "RS")):
        # Asymmetric: verify against the public key from JWKS.
        signing_key = _jwks_client().get_signing_key_from_jwt(token).key
        return jwt.decode(token, signing_key, algorithms=[alg], audience="authenticated")
    # Symmetric legacy: verify with the shared secret.
    return jwt.decode(
        token, settings.supabase_jwt_secret, algorithms=["HS256"], audience="authenticated"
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
