"""Run business logic. See API-CONTRACTS §1.5, §1.6, §1.9-lineage.

Key rule (ADR-006): we never compute the DNA hash here — we send `parameters`
and the DB's trg_dna_check computes/stores the hash. State changes on runs
(metric insert, complete, fail) fire DB triggers; we never create alerts,
scores, or graveyard rows ourselves.
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from db import get_user_client
from errors import APIError
from schemas.run import CompleteRequest, FailRequest, MetricCreate, RunCreate


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def check_dna(token: str, experiment_id: str, parameters: dict) -> dict:
    result = (
        get_user_client(token)
        .rpc(
            "check_parameter_dna",
            {"p_experiment_id": experiment_id, "p_parameters": parameters},
        )
        .execute()
    )
    row = result.data[0] if result.data else None
    if not row:
        return {"duplicate": False, "dna_hash": None, "original_run": None}

    original = None
    if row.get("duplicate"):
        original = {
            "id": row["run_id"],
            "created_at": row["created_at"],
            "composite_score": row["composite_score"],
        }
    return {
        "duplicate": row["duplicate"],
        "dna_hash": row["dna_hash"],
        "original_run": original,
    }


def create_run(token: str, user_id: str, body: RunCreate) -> dict:
    payload = {
        "experiment_id": body.experiment_id,
        "user_id": user_id,
        "name": body.name or "Untitled run",
        "parameters": body.parameters,
        "status": "pending",
        "started_at": _now_iso(),
    }
    if body.parent_run_id:
        payload["parent_run_id"] = body.parent_run_id

    result = get_user_client(token).table("runs").insert(payload).execute()
    if not result.data:
        raise APIError(400, "VALIDATION_ERROR", "Could not create run")
    run = result.data[0]
    return {
        "id": run["id"],
        "status": run["status"],
        "dna_hash": run.get("dna_hash"),  # set by the trigger, returned on insert
        "created_at": run["created_at"],
    }


def log_metric(token: str, run_id: str, body: MetricCreate) -> dict:
    # This insert fires trg_alert_engine in the DB.
    result = (
        get_user_client(token)
        .table("metrics")
        .insert(
            {
                "run_id": run_id,
                "epoch": body.epoch,
                "metric_name": body.metric_name,
                "metric_value": body.metric_value,
            }
        )
        .execute()
    )
    if not result.data:
        raise APIError(400, "VALIDATION_ERROR", "Could not log metric")
    return {"ok": True, "metric_id": result.data[0]["id"]}


def complete_run(token: str, run_id: str, body: CompleteRequest) -> dict:
    client = get_user_client(token)

    existing = client.table("runs").select("started_at").eq("id", run_id).execute()
    if not existing.data:
        raise APIError(404, "NOT_FOUND", "Run not found")

    ended = datetime.now(timezone.utc)
    update = {"status": "completed", "ended_at": ended.isoformat()}

    started = existing.data[0].get("started_at")
    if started:
        started_dt = datetime.fromisoformat(started.replace("Z", "+00:00"))
        update["duration_seconds"] = round((ended - started_dt).total_seconds(), 2)
    if body.memory_mb is not None:
        update["memory_mb"] = body.memory_mb

    # This UPDATE fires trg_score_trigger (scoring) and trg_rogue_run_detector.
    updated = client.table("runs").update(update).eq("id", run_id).execute()
    if not updated.data:
        raise APIError(404, "NOT_FOUND", "Run not found")

    # Scoring just changed, so refresh the materialised leaderboard view.
    client.rpc("refresh_leaderboard", {}).execute()

    # Read back what the triggers produced.
    score = client.table("scores").select("composite_score").eq("run_id", run_id).execute()
    rogue = (
        client.table("alerts")
        .select("id")
        .eq("run_id", run_id)
        .eq("alert_type", "rogue_run")
        .execute()
    )
    return {
        "ok": True,
        "status": "completed",
        "composite_score": score.data[0]["composite_score"] if score.data else None,
        "is_rogue": bool(rogue.data),
    }


def fail_run(token: str, run_id: str, body: FailRequest) -> dict:
    client = get_user_client(token)
    # This UPDATE fires trg_auto_archive, which inserts the graveyard row.
    updated = (
        client.table("runs").update({"status": "failed"}).eq("id", run_id).execute()
    )
    if not updated.data:
        raise APIError(404, "NOT_FOUND", "Run not found")

    # The trigger inserted a graveyard row with a placeholder reason; set the real one.
    client.table("graveyard").update({"failure_reason": body.failure_reason}).eq(
        "run_id", run_id
    ).execute()
    gy = client.table("graveyard").select("archived_at").eq("run_id", run_id).execute()
    return {
        "ok": True,
        "status": "failed",
        "archived_at": gy.data[0]["archived_at"] if gy.data else None,
    }


def list_runs(
    token: str, experiment_id: str, status: str | None = None, is_rogue: bool | None = None
) -> list[dict]:
    client = get_user_client(token)
    query = (
        client.table("runs")
        .select("*, scores(composite_score, accuracy_score, speed_score, memory_score)")
        .eq("experiment_id", experiment_id)
    )
    if status:
        query = query.eq("status", status)
    runs = query.order("created_at").execute().data or []
    if not runs:
        return []

    run_ids = [r["id"] for r in runs]

    # These two lookups are independent — run them in parallel so we pay one
    # network round-trip to Supabase instead of two (matters on a slow link).
    def q_rogue():
        return (
            client.table("alerts")
            .select("run_id")
            .eq("alert_type", "rogue_run")
            .in_("run_id", run_ids)
            .execute()
            .data
            or []
        )

    def q_metrics():
        # Latest value per (run, metric_name): epoch-ascending so the last wins.
        return (
            client.table("metrics")
            .select("run_id, metric_name, metric_value, epoch")
            .in_("run_id", run_ids)
            .order("epoch")
            .execute()
            .data
            or []
        )

    with ThreadPoolExecutor(max_workers=2) as ex:
        f_rogue, f_metrics = ex.submit(q_rogue), ex.submit(q_metrics)
        rogue_rows = f_rogue.result()
        metric_rows = f_metrics.result()

    rogue_ids = {a["run_id"] for a in rogue_rows}
    latest: dict[tuple[str, str], float] = {}
    for m in metric_rows:
        latest[(m["run_id"], m["metric_name"])] = m["metric_value"]

    out = []
    for r in runs:
        # scores.run_id is UNIQUE, so PostgREST embeds it as a single object
        # (or None), not a list. Normalise either shape.
        score = r.pop("scores", None)
        if isinstance(score, list):
            score = score[0] if score else None
        out.append(
            {
                "id": r["id"],
                "name": r["name"],
                "status": r["status"],
                "parameters": r["parameters"],
                "latest_metrics": {
                    name: val for (rid, name), val in latest.items() if rid == r["id"]
                },
                "composite_score": score["composite_score"] if score else None,
                "duration_seconds": r.get("duration_seconds"),
                "memory_mb": r.get("memory_mb"),
                "is_rogue": r["id"] in rogue_ids,
                "parent_run_id": r.get("parent_run_id"),
                "created_at": r["created_at"],
            }
        )

    if is_rogue is not None:
        out = [r for r in out if r["is_rogue"] == is_rogue]
    return out


def get_run(token: str, run_id: str) -> dict:
    client = get_user_client(token)
    result = (
        client.table("runs").select("*, scores(*)").eq("id", run_id).execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Run not found")
    run = result.data[0]

    score = run.pop("scores", None)
    if isinstance(score, list):
        score = score[0] if score else None
    run["score"] = score

    # The four detail lookups below are independent of each other — fetch them
    # concurrently so RunDetail pays one round-trip's worth of latency, not four.
    def q_metrics():
        return (
            client.table("metrics")
            .select("metric_name, epoch, metric_value")
            .eq("run_id", run_id)
            .order("epoch")
            .execute()
            .data
            or []
        )

    def q_alerts():
        return (
            client.table("alerts")
            .select("id, alert_type, message, dismissed_at, created_at")
            .eq("run_id", run_id)
            .order("created_at")
            .execute()
            .data
            or []
        )

    def q_annotations():
        return (
            client.table("annotations").select("id", count="exact").eq("run_id", run_id).execute()
        )

    def q_graveyard():
        return client.table("graveyard").select("*").eq("run_id", run_id).execute()

    with ThreadPoolExecutor(max_workers=4) as ex:
        f_metrics = ex.submit(q_metrics)
        f_alerts = ex.submit(q_alerts)
        f_ann = ex.submit(q_annotations)
        f_gy = ex.submit(q_graveyard)
        metric_rows = f_metrics.result()
        alerts = f_alerts.result()
        ann = f_ann.result()
        gy = f_gy.result()

    history: dict[str, list] = {}
    for m in metric_rows:
        history.setdefault(m["metric_name"], []).append(
            {"epoch": m["epoch"], "value": m["metric_value"]}
        )
    run["metric_history"] = [{"metric_name": k, "points": v} for k, v in history.items()]

    run["alerts"] = alerts
    run["is_rogue"] = any(a["alert_type"] == "rogue_run" for a in alerts)
    run["annotation_count"] = ann.count if ann.count is not None else len(ann.data or [])
    run["graveyard"] = gy.data[0] if gy.data else None
    return run


def get_lineage(token: str, run_id: str) -> dict:
    # get_run_lineage returns FLAT rows (root→down with depth); we nest them.
    rows = (
        get_user_client(token)
        .rpc("get_run_lineage", {"p_run_id": run_id})
        .execute()
        .data
        or []
    )
    if not rows:
        raise APIError(404, "NOT_FOUND", "Run not found")

    nodes = {
        r["run_id"]: {
            "run_id": r["run_id"],
            "name": r["name"],
            "status": r["status"],
            "depth": r["depth"],
            "children": [],
        }
        for r in rows
    }
    root = None
    for r in rows:  # rows are depth-ascending, so a parent is always seen first
        node = nodes[r["run_id"]]
        parent_id = r.get("parent_run_id")
        if parent_id and parent_id in nodes:
            nodes[parent_id]["children"].append(node)
        elif root is None:
            root = node
    return {"root": root}


def compare_runs(token: str, run_a: str, run_b: str) -> dict:
    rows = (
        get_user_client(token)
        .rpc("compare_runs", {"p_run_a": run_a, "p_run_b": run_b})
        .execute()
        .data
        or []
    )
    params = [
        {"key": r["key"], "a": r["value_a"], "b": r["value_b"], "differs": r["differs"]}
        for r in rows
        if r["kind"] == "param"
    ]
    metrics = []
    for r in rows:
        if r["kind"] != "metric":
            continue
        a, b = r["value_a"], r["value_b"]
        delta = (b - a) if isinstance(a, (int, float)) and isinstance(b, (int, float)) else None
        metrics.append({"key": r["key"], "a": a, "b": b, "differs": r["differs"], "delta": delta})
    return {"run_a": {"id": run_a}, "run_b": {"id": run_b}, "parameters": params, "metrics": metrics}
