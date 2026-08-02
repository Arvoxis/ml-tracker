"""Leaderboard endpoint (API-CONTRACTS §1.7)."""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from services import leaderboard_service

router = APIRouter()


@router.get("/{experiment_id}")
def leaderboard(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return leaderboard_service.leaderboard(user.token, experiment_id)
