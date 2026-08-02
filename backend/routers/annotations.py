"""Annotation (team comment) endpoints (API-CONTRACTS §1.10).

Prefix is /api (set in main.py) because paths span two shapes:
  /runs/{run_id}/annotations   and   /annotations/{annotation_id}
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.annotation import AnnotationCreate
from services import annotations_service

router = APIRouter()


@router.get("/runs/{run_id}/annotations")
def list_annotations(run_id: str, user: CurrentUser = Depends(get_current_user)):
    return annotations_service.list_annotations(user.token, run_id)


@router.post("/runs/{run_id}/annotations", status_code=201)
def add_annotation(
    run_id: str, body: AnnotationCreate, user: CurrentUser = Depends(get_current_user)
):
    return annotations_service.add_annotation(user.token, run_id, user.id, body.comment)


@router.delete("/annotations/{annotation_id}", status_code=204)
def delete_annotation(annotation_id: str, user: CurrentUser = Depends(get_current_user)):
    annotations_service.delete_annotation(user.token, annotation_id)
    return None
