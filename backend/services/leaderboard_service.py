"""Leaderboard business logic. See API-CONTRACTS §1.7.

Reads `leaderboard_view` — a MATERIALISED view that does the RANK() in SQL.
Because it's materialised, it must be refreshed after scoring (see
runs_service.complete_run and experiments_service.set_weights, which call the
refresh_leaderboard rpc).
"""
from db import get_user_client

_COLUMNS = (
    "rank, run_id, run_name, composite_score, accuracy_score, "
    "speed_score, memory_score, duration_seconds, is_rogue"
)


def leaderboard(token: str, experiment_id: str) -> list[dict]:
    return (
        get_user_client(token)
        .table("leaderboard_view")
        .select(_COLUMNS)
        .eq("experiment_id", experiment_id)
        .order("rank")
        .execute()
        .data
        or []
    )
