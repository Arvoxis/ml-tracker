"""Alert business logic. See API-CONTRACTS §1.8.

Read + dismiss only. Alerts are created by DB triggers, never here.
The active list reads `active_alerts_view` (pre-filtered to undismissed alerts,
with run + experiment names joined in). The "all alerts" path reads the table.
"""
from datetime import datetime, timezone

from db import get_user_client
from errors import APIError


def list_alerts(token: str, active: bool = True, experiment_id: str | None = None) -> list[dict]:
    client = get_user_client(token)

    if active:
        query = client.table("active_alerts_view").select("*")
        if experiment_id:
            query = query.eq("experiment_id", experiment_id)
        rows = query.order("created_at", desc=True).execute().data or []
        # The view names the PK `alert_id`; expose it as `id` per the contract.
        for a in rows:
            a["id"] = a.get("alert_id")
            a["dismissed_at"] = None  # active by definition
        return rows

    # All alerts including dismissed: read the base table.
    query = client.table("alerts").select("*, runs(name)")
    if experiment_id:
        query = query.eq("experiment_id", experiment_id)
    rows = query.order("created_at", desc=True).execute().data or []
    for a in rows:
        run = a.pop("runs", None)
        a["run_name"] = run["name"] if run else None
    return rows


def dismiss(token: str, alert_id: str) -> dict:
    result = (
        get_user_client(token)
        .table("alerts")
        .update({"dismissed_at": datetime.now(timezone.utc).isoformat()})
        .eq("id", alert_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Alert not found")
    return {"ok": True}


def dismiss_all(token: str) -> dict:
    result = (
        get_user_client(token)
        .table("alerts")
        .update({"dismissed_at": datetime.now(timezone.utc).isoformat()})
        .is_("dismissed_at", "null")
        .execute()
    )
    return {"ok": True, "dismissed": len(result.data or [])}
