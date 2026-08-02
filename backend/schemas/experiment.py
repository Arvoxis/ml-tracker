"""Experiment + metric-weights models. See API-CONTRACTS §1.4."""
from datetime import datetime

from pydantic import BaseModel


class ExperimentCreate(BaseModel):
    project_id: str
    name: str
    description: str | None = None
    goal_metric: str = "accuracy"


class ExperimentOut(BaseModel):
    id: str
    project_id: str
    name: str
    description: str | None = None
    goal_metric: str
    run_count: int = 0
    created_at: datetime | None = None


class WeightsUpdate(BaseModel):
    accuracy_weight: float
    speed_weight: float
    memory_weight: float


class WeightsOut(BaseModel):
    accuracy_weight: float
    speed_weight: float
    memory_weight: float
