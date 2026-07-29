"""Experiment endpoints incl. metric weights (API-CONTRACTS §1.4)."""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


@router.get("")
def list_experiments(project_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "list experiments in project", "project_id": project_id}


@router.post("", status_code=201)
def create_experiment(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "create experiment (+ default metric_weights row)"}


@router.get("/{experiment_id}")
def get_experiment(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "get experiment", "experiment_id": experiment_id}


@router.get("/{experiment_id}/weights")
def get_weights(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "return metric_weights row"}


@router.put("/{experiment_id}/weights")
def set_weights(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    # Real impl: validate weights sum to 1.0, then rpc('calculate_experiment_scores').
    return {"todo": "update weights + rescore whole experiment"}
