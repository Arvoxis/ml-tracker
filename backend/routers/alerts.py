"""Alert endpoints (API-CONTRACTS §1.8).

Read + dismiss only. Alerts are CREATED by database triggers, never here.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


@router.get("")
def list_alerts(active: bool = True, experiment_id: str | None = None,
                user: CurrentUser = Depends(get_current_user)):
    return {"todo": "list alerts (active = dismissed_at IS NULL)", "active": active}


@router.patch("/dismiss-all")
def dismiss_all(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "set dismissed_at on all active alerts"}


@router.patch("/{alert_id}/dismiss")
def dismiss(alert_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "set dismissed_at = now()", "alert_id": alert_id}
