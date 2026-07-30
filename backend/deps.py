"""Shared FastAPI dependencies.

get_current_user is the keystone: the single gate every protected endpoint
reuses via `Depends(get_current_user)`. It

  1. pulls the Bearer token off the Authorization header,
  2. verifies it against Supabase's JWT secret (HS256),
  3. returns a small CurrentUser carrying the id, email, and the raw token.

We verify LOCALLY with the shared secret instead of calling Supabase on every
request — no network round-trip per API call. The raw token is kept on
CurrentUser so an endpoint can build a user-scoped Supabase client
(db.get_user_client) and let RLS do the access control.

Note: this assumes Supabase's classic HS256 JWT (Project Settings > API > JWT
secret). If the project is switched to asymmetric keys (RS256/ES256), verify
against the JWKS endpoint instead.
"""
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from config import settings

# auto_error=True → a missing/malformed Authorization header 401s automatically.
_bearer = HTTPBearer(auto_error=True)


class CurrentUser(BaseModel):
    id: str            # the user's UUID (JWT "sub" claim) — matches users.id
    email: str | None = None
    token: str         # raw JWT, for building a user-scoped Supabase client


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> CurrentUser:
    token = credentials.credentials
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",  # the audience Supabase stamps on user tokens
        )
    except jwt.PyJWTError as exc:
        # TODO: once we add the {detail, code} error handler, raise the envelope.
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
