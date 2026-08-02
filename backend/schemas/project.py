"""Project models. See API-CONTRACTS §1.3.

Note the split: `ProjectCreate` is what the CLIENT sends (no id, no user_id —
those come from the DB and the JWT). `ProjectOut` is what we RETURN. Keeping
input and output models separate is what stops a client from ever setting
fields it shouldn't (like user_id or id).
"""
from datetime import datetime

from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str
    description: str | None = None
    domain: str | None = None


class ProjectUpdate(BaseModel):
    # All optional — PATCH only touches the fields the client actually sends.
    name: str | None = None
    description: str | None = None
    domain: str | None = None


class ProjectOut(BaseModel):
    id: str
    name: str
    description: str | None = None
    domain: str | None = None
    experiment_count: int = 0
    created_at: datetime | None = None
