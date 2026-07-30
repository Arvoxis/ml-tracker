"""Shared enums — mirror the CHECK constraints in db/schema.sql exactly.

Subclassing `str, Enum` means these serialize to their plain string value
("completed", not "RunStatus.completed"), so JSON matches the database, and
FastAPI rejects any value outside the set automatically.
"""
from enum import Enum


class UserRole(str, Enum):
    researcher = "researcher"
    admin = "admin"


class RunStatus(str, Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"
    archived = "archived"


class AlertType(str, Enum):
    accuracy_regression = "accuracy_regression"
    duration_anomaly = "duration_anomaly"
    duplicate_dna = "duplicate_dna"
    rogue_run = "rogue_run"
