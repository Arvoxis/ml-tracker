"""Annotation (team comment) endpoints (API-CONTRACTS §1.10).

Prefix is /api (set in main.py) because paths span two shapes:
  /runs/{run_id}/annotations   and   /annotations/{annotation_id}
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user

router = APIRouter()


@router.get("/runs/{run_id}/annotations")
def list_annotations(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "list comments on run (flat, by created_at)", "run_id": run_id}


@router.post("/runs/{run_id}/annotations", status_code=201)
def add_annotation(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "insert comment", "run_id": run_id, "user_id": user.id}


@router.delete("/annotations/{annotation_id}", status_code=204)
def delete_annotation(annotation_id: str, user: CurrentUser = Depends(get_current_user)):
    return None
