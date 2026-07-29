"""Leaderboard endpoint (API-CONTRACTS §1.7). Reads the scores view."""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


@router.get("/{experiment_id}")
def leaderboard(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "ranked completed runs with score breakdown", "experiment_id": experiment_id}
