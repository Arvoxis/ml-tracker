"""Run endpoints (API-CONTRACTS §1.5, §1.6, §1.9-lineage).

IMPORTANT ordering: static paths (/check-dna, /compare) are declared BEFORE the
dynamic /{run_id} routes. FastAPI matches in declaration order, so if /{run_id}
came first it would swallow "check-dna" as an id.

Reminder: metrics-insert, complete, and fail each fire DATABASE triggers. This
router never creates alerts, scores, or graveyard rows itself.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


# --- static paths first ---
@router.post("/check-dna")
def check_dna(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "hash params, look for duplicate DNA in experiment (warn only)"}


@router.get("/compare")
def compare_runs(a: str, b: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "diff two runs", "a": a, "b": b}


# --- collection + create ---
@router.get("")
def list_runs(experiment_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "list runs in experiment", "experiment_id": experiment_id}


@router.post("", status_code=201)
def create_run(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "insert run (status=pending), compute dna_hash"}


# --- dynamic /{run_id} routes ---
@router.get("/{run_id}")
def get_run(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "full run detail + metric_history + score + alerts", "run_id": run_id}


@router.post("/{run_id}/metrics", status_code=201)
def log_metric(run_id: str, user: CurrentUser = Depends(get_current_user)):
    # Insert into metrics → alert-engine trigger fires in the DB.
    return {"todo": "insert metric row", "run_id": run_id}


@router.patch("/{run_id}/complete")
def complete_run(run_id: str, user: CurrentUser = Depends(get_current_user)):
    # Mark completed → scoring + rogue-detector triggers fire in the DB.
    return {"todo": "mark completed, set duration, trigger scoring", "run_id": run_id}


@router.patch("/{run_id}/fail")
def fail_run(run_id: str, user: CurrentUser = Depends(get_current_user)):
    # Mark failed → auto-archive trigger moves it to the graveyard.
    return {"todo": "mark failed, archive to graveyard", "run_id": run_id}


@router.get("/{run_id}/lineage")
def run_lineage(run_id: str, user: CurrentUser = Depends(get_current_user)):
    # rpc('get_run_lineage') returns FLAT rows; we nest them into a tree here.
    return {"todo": "recursive lineage → nested tree", "run_id": run_id}
