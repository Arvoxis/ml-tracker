"""Auth endpoints — thin wrappers over Supabase Auth (API-CONTRACTS §1.2).

These are the only endpoints (besides /health) that DON'T require a token —
they're how you get one. Stubs for now.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.user import LoginRequest, RegisterRequest

router = APIRouter()


@router.post("/register", status_code=201)
def register(body: RegisterRequest):
    return {"todo": "create auth user + profile row, return token", "email": body.email}


@router.post("/login")
def login(body: LoginRequest):
    return {"todo": "sign in via Supabase Auth, return token", "email": body.email}


@router.get("/me")
def me(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "return current user profile", "user_id": user.id}
