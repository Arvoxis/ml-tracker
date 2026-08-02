"""Run endpoints (API-CONTRACTS §1.5, §1.6, §1.9-lineage).

Static paths (/check-dna, /compare) are declared BEFORE the dynamic /{run_id}
routes so FastAPI doesn't match "check-dna" as an id.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.run import CheckDnaRequest, CompleteRequest, FailRequest, MetricCreate, RunCreate
from services import runs_service

router = APIRouter()


# --- static paths first ---
@router.post("/check-dna")
def check_dna(body: CheckDnaRequest, user: CurrentUser = Depends(get_current_user)):
    return runs_service.check_dna(user.token, body.experiment_id, body.parameters)


@router.get("/compare")
def compare_runs(a: str, b: str, user: CurrentUser = Depends(get_current_user)):
    return runs_service.compare_runs(user.token, a, b)


# --- collection + create ---
@router.get("")
def list_runs(
    experiment_id: str,
    status: str | None = None,
    is_rogue: bool | None = None,
    user: CurrentUser = Depends(get_current_user),
):
    return runs_service.list_runs(user.token, experiment_id, status, is_rogue)


@router.post("", status_code=201)
def create_run(body: RunCreate, user: CurrentUser = Depends(get_current_user)):
    return runs_service.create_run(user.token, user.id, body)


# --- dynamic /{run_id} routes ---
@router.get("/{run_id}")
def get_run(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return runs_service.get_run(user.token, run_id)


@router.post("/{run_id}/metrics", status_code=201)
def log_metric(run_id: str, body: MetricCreate, user: CurrentUser = Depends(get_current_user)):
    return runs_service.log_metric(user.token, run_id, body)


@router.patch("/{run_id}/complete")
def complete_run(
    run_id: str, body: CompleteRequest, user: CurrentUser = Depends(get_current_user)
):
    return runs_service.complete_run(user.token, run_id, body)


@router.patch("/{run_id}/fail")
def fail_run(run_id: str, body: FailRequest, user: CurrentUser = Depends(get_current_user)):
    return runs_service.fail_run(user.token, run_id, body)


@router.get("/{run_id}/lineage")
def run_lineage(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return runs_service.get_lineage(user.token, run_id)
