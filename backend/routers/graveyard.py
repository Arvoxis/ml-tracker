"""Graveyard & revival endpoints (API-CONTRACTS §1.9).

Revival calls rpc('revive_run'), which creates a child run with parent_run_id
set — we don't reimplement that lineage logic in Python.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


@router.get("")
def list_graveyard(experiment_id: str | None = None,
                   user: CurrentUser = Depends(get_current_user)):
    return {"todo": "list archived failed runs"}


@router.patch("/{run_id}")
def edit_reason(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "update failure_reason", "run_id": run_id}


@router.post("/{run_id}/revive", status_code=201)
def revive(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "rpc('revive_run') → new child run", "run_id": run_id}
