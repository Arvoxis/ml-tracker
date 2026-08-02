"""NL search request model. See API-CONTRACTS §1.11."""
from pydantic import BaseModel


class NLSearchRequest(BaseModel):
    question: str
