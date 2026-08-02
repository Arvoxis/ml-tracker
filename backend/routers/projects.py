"""Project endpoints (API-CONTRACTS §1.3).

Every route is behind auth (Depends(get_current_user)) and passes the user's
token down so RLS scopes the data to them. This is the template every other
CRUD router follows.
"""
from fastapi import APIRouter, Depends

from deps import CurrentUser, get_current_user
from schemas.project import ProjectCreate, ProjectOut, ProjectUpdate
from services import projects_service

router = APIRouter()


@router.get("", response_model=list[ProjectOut])
def list_projects(user: CurrentUser = Depends(get_current_user)):
    return projects_service.list_projects(user.token)


@router.post("", response_model=ProjectOut, status_code=201)
def create_project(body: ProjectCreate, user: CurrentUser = Depends(get_current_user)):
    return projects_service.create_project(user.token, user.id, body)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: str, user: CurrentUser = Depends(get_current_user)):
    return projects_service.get_project(user.token, project_id)


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: str, body: ProjectUpdate, user: CurrentUser = Depends(get_current_user)
):
    return projects_service.update_project(user.token, project_id, body)


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str, user: CurrentUser = Depends(get_current_user)):
    projects_service.delete_project(user.token, project_id)
    return None
