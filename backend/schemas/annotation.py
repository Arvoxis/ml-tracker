"""Annotation model. See API-CONTRACTS §1.10."""
from pydantic import BaseModel


class AnnotationCreate(BaseModel):
    comment: str
