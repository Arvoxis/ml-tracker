"""Graveyard & revival endpoints (API-CONTRACTS §1.9)."""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.run import FailRequest
from services import graveyard_service

router = APIRouter()


@router.get("")
def list_graveyard(
    experiment_id: str | None = None, user: CurrentUser = Depends(get_current_user)
):
    return graveyard_service.list_graveyard(user.token, experiment_id)


@router.patch("/{run_id}")
def edit_reason(run_id: str, body: FailRequest, user: CurrentUser = Depends(get_current_user)):
    return graveyard_service.edit_reason(user.token, run_id, body.failure_reason)


@router.post("/{run_id}/revive", status_code=201)
def revive(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return graveyard_service.revive(user.token, run_id, user.id)
