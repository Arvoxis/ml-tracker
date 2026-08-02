"""Experiment business logic. See API-CONTRACTS §1.4."""
from db import get_user_client
from errors import APIError
from schemas.experiment import ExperimentCreate, WeightsUpdate

DEFAULT_WEIGHTS = {"accuracy_weight": 0.6, "speed_weight": 0.25, "memory_weight": 0.15}


def list_experiments(token: str, project_id: str) -> list[dict]:
    result = (
        get_user_client(token)
        .table("experiments")
        .select("*, runs(count)")
        .eq("project_id", project_id)
        .order("created_at")
        .execute()
    )
    experiments = []
    for row in result.data or []:
        embedded = row.pop("runs", None)
        row["run_count"] = embedded[0]["count"] if embedded else 0
        experiments.append(row)
    return experiments


def create_experiment(token: str, body: ExperimentCreate) -> dict:
    client = get_user_client(token)
    result = (
        client.table("experiments")
        .insert(
            {
                "project_id": body.project_id,
                "name": body.name,
                "description": body.description,
                "goal_metric": body.goal_metric,
            }
        )
        .execute()
    )
    if not result.data:
        raise APIError(400, "VALIDATION_ERROR", "Could not create experiment")
    experiment = result.data[0]

    # Every experiment needs a metric_weights row (with defaults) so scoring works.
    client.table("metric_weights").insert(
        {"experiment_id": experiment["id"], **DEFAULT_WEIGHTS}
    ).execute()

    experiment["run_count"] = 0
    return experiment


def get_experiment(token: str, experiment_id: str) -> dict:
    result = (
        get_user_client(token)
        .table("experiments")
        .select("*")
        .eq("id", experiment_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Experiment not found")
    return result.data[0]


def get_weights(token: str, experiment_id: str) -> dict:
    result = (
        get_user_client(token)
        .table("metric_weights")
        .select("accuracy_weight, speed_weight, memory_weight")
        .eq("experiment_id", experiment_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Weights not found for experiment")
    return result.data[0]


def set_weights(token: str, experiment_id: str, body: WeightsUpdate) -> dict:
    total = body.accuracy_weight + body.speed_weight + body.memory_weight
    if abs(total - 1.0) > 0.001:
        raise APIError(422, "VALIDATION_ERROR", f"Weights must sum to 1.0 (got {total})")

    client = get_user_client(token)
    updated = (
        client.table("metric_weights")
        .update(
            {
                "accuracy_weight": body.accuracy_weight,
                "speed_weight": body.speed_weight,
                "memory_weight": body.memory_weight,
            }
        )
        .eq("experiment_id", experiment_id)
        .execute()
    )
    if not updated.data:
        raise APIError(404, "NOT_FOUND", "Experiment weights not found")

    # Re-score the whole experiment so the leaderboard reflects the new weights.
    rescored = client.rpc(
        "recalculate_leaderboard", {"p_experiment_id": experiment_id}
    ).execute()
    # Refresh the materialised leaderboard view so the new ranking is visible.
    client.rpc("refresh_leaderboard", {}).execute()
    return {"ok": True, "runs_rescored": rescored.data}
