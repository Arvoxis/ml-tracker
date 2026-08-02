"""Alert endpoints (API-CONTRACTS §1.8). Read + dismiss only."""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from services import alerts_service

router = APIRouter()


@router.get("")
def list_alerts(
    active: bool = True,
    experiment_id: str | None = None,
    user: CurrentUser = Depends(get_current_user),
):
    return alerts_service.list_alerts(user.token, active, experiment_id)


@router.patch("/dismiss-all")
def dismiss_all(user: CurrentUser = Depends(get_current_user)):
    return alerts_service.dismiss_all(user.token)


@router.patch("/{alert_id}/dismiss")
def dismiss(alert_id: str, user: CurrentUser = Depends(get_current_user)):
    return alerts_service.dismiss(user.token, alert_id)
