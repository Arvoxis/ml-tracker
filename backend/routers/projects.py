"""Project endpoints (API-CONTRACTS §1.3).

Every route depends on get_current_user, so the whole router is behind auth.
This is the template every other CRUD router follows.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.project import ProjectCreate

router = APIRouter()


@router.get("")
def list_projects(user: CurrentUser = Depends(get_current_user)):
    return {"todo": "list projects owned by user", "user_id": user.id}


@router.post("", status_code=201)
def create_project(body: ProjectCreate, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "insert project", "name": body.name, "user_id": user.id}


@router.get("/{project_id}")
def get_project(project_id: str, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "get one project", "project_id": project_id}


@router.patch("/{project_id}")
def update_project(project_id: str, body: ProjectCreate, user: CurrentUser = Depends(get_current_user)):
    return {"todo": "update project", "project_id": project_id}


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str, user: CurrentUser = Depends(get_current_user)):
    return None
