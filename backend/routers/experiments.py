"""Experiment endpoints incl. metric weights (API-CONTRACTS §1.4)."""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.experiment import ExperimentCreate, ExperimentOut, WeightsOut, WeightsUpdate
from services import experiments_service

router = APIRouter()


@router.get("", response_model=list[ExperimentOut])
def list_experiments(project_id: str, user: CurrentUser = Depends(get_current_user)):
    return experiments_service.list_experiments(user.token, project_id)


@router.post("", response_model=ExperimentOut, status_code=201)
def create_experiment(body: ExperimentCreate, user: CurrentUser = Depends(get_current_user)):
    return experiments_service.create_experiment(user.token, body)


@router.get("/{experiment_id}", response_model=ExperimentOut)
def get_experiment(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return experiments_service.get_experiment(user.token, experiment_id)


@router.get("/{experiment_id}/weights", response_model=WeightsOut)
def get_weights(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return experiments_service.get_weights(user.token, experiment_id)


@router.put("/{experiment_id}/weights")
def set_weights(
    experiment_id: str, body: WeightsUpdate, user: CurrentUser = Depends(get_current_user)
):
    return experiments_service.set_weights(user.token, experiment_id, body)
