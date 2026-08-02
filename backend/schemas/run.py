"""Run-related request models. See API-CONTRACTS §1.5.

Response shapes for runs are rich/nested, so services return plain dicts rather
than strict response models — FastAPI serializes them fine.
"""
from pydantic import BaseModel


class CheckDnaRequest(BaseModel):
    experiment_id: str
    parameters: dict


class RunCreate(BaseModel):
    experiment_id: str
    name: str | None = None
    parameters: dict
    parent_run_id: str | None = None
    # NOTE: no dna_hash — the database computes it (ADR-006).


class MetricCreate(BaseModel):
    epoch: int
    metric_name: str
    metric_value: float


class CompleteRequest(BaseModel):
    memory_mb: float | None = None


class FailRequest(BaseModel):
    failure_reason: str
