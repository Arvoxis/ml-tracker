"""Auth endpoints — thin wrappers over the auth service (API-CONTRACTS §1.2).

These are the only endpoints (besides /health) that DON'T require a token —
they're how you get one.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.user import LoginRequest, RegisterRequest, TokenResponse, UserOut
from services import auth_service

router = APIRouter()


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(body: RegisterRequest):
    return auth_service.register_user(body)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest):
    return auth_service.login_user(body)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser = Depends(get_current_user)):
    return auth_service.get_profile(user.id, user.token)
