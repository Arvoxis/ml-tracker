"""Graveyard + revival business logic. See API-CONTRACTS §1.9."""
from db import get_user_client
from errors import APIError


def list_graveyard(token: str, experiment_id: str | None = None) -> list[dict]:
    client = get_user_client(token)
    rows = (
        client.table("graveyard")
        .select("*, runs(name, parameters, experiment_id)")
        .order("archived_at", desc=True)
        .execute()
        .data
        or []
    )

    # Derive is_revived: a run is revived if some run points to it as parent.
    run_ids = [g["run_id"] for g in rows]
    revived_parents = set()
    if run_ids:
        children = (
            client.table("runs")
            .select("parent_run_id")
            .in_("parent_run_id", run_ids)
            .execute()
            .data
            or []
        )
        revived_parents = {c["parent_run_id"] for c in children if c["parent_run_id"]}

    out = []
    for g in rows:
        run = g.pop("runs", None) or {}
        if experiment_id and run.get("experiment_id") != experiment_id:
            continue
        out.append(
            {
                "run_id": g["run_id"],
                "run_name": run.get("name"),
                "failure_reason": g["failure_reason"],
                "archived_at": g["archived_at"],
                "is_revived": g["run_id"] in revived_parents,
                "parameters": run.get("parameters"),
            }
        )
    return out


def edit_reason(token: str, run_id: str, failure_reason: str) -> dict:
    result = (
        get_user_client(token)
        .table("graveyard")
        .update({"failure_reason": failure_reason})
        .eq("run_id", run_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Graveyard entry not found")
    return {"ok": True, "run_id": run_id, "failure_reason": failure_reason}


def revive(token: str, run_id: str, user_id: str) -> dict:
    # revive_run creates a new run with parent_run_id = run_id, copies params.
    result = (
        get_user_client(token)
        .rpc("revive_run", {"p_run_id": run_id, "p_user_id": user_id})
        .execute()
    )
    new_run_id = result.data
    if not new_run_id:
        raise APIError(404, "NOT_FOUND", "Run not found or could not be revived")
    return {"new_run_id": new_run_id, "parent_run_id": run_id, "status": "pending"}
