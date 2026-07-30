"""User / auth models. See API-CONTRACTS §1.2."""
from datetime import datetime

from pydantic import BaseModel, EmailStr

from .common import UserRole


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: UserRole = UserRole.researcher


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str                     # UUID string, matches users.id
    name: str
    email: EmailStr
    role: UserRole
    created_at: datetime | None = None


class TokenResponse(BaseModel):
    user: UserOut
    access_token: str
    token_type: str = "bearer"
