"""Project business logic.

Every call uses the USER's token (get_user_client) so RLS enforces ownership at
the database level — a user physically cannot read or change another user's
projects, even if we had a bug here. See [[Supabase Client and RLS]].
"""
from db import get_user_client
from errors import APIError
from schemas.project import ProjectCreate, ProjectUpdate


def list_projects(token: str) -> list[dict]:
    # "experiments(count)" is a PostgREST embedded aggregate: it returns the
    # number of related experiment rows per project, so the frontend gets
    # experiment_count without a second request.
    result = (
        get_user_client(token)
        .table("projects")
        .select("*, experiments(count)")
        .order("created_at")
        .execute()
    )

    projects = []
    for row in result.data or []:
        embedded = row.pop("experiments", None)
        row["experiment_count"] = embedded[0]["count"] if embedded else 0
        projects.append(row)
    return projects


def create_project(token: str, user_id: str, body: ProjectCreate) -> dict:
    # We set user_id from the JWT (never from the client). RLS also checks that
    # user_id == auth.uid() on insert, so this is enforced twice.
    result = (
        get_user_client(token)
        .table("projects")
        .insert(
            {
                "user_id": user_id,
                "name": body.name,
                "description": body.description,
                "domain": body.domain,
            }
        )
        .execute()
    )
    if not result.data:
        raise APIError(400, "VALIDATION_ERROR", "Could not create project")
    return result.data[0]


def get_project(token: str, project_id: str) -> dict:
    result = (
        get_user_client(token)
        .table("projects")
        .select("*")
        .eq("id", project_id)
        .execute()
    )
    # RLS returns an empty list (not an error) when the row isn't yours, so a
    # missing row means "not found OR not yours" → 404 either way (§5).
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Project not found")
    return result.data[0]


def update_project(token: str, project_id: str, body: ProjectUpdate) -> dict:
    # Only send fields the client actually provided (skip the None defaults).
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise APIError(422, "VALIDATION_ERROR", "No fields to update")

    result = (
        get_user_client(token)
        .table("projects")
        .update(changes)
        .eq("id", project_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Project not found")
    return result.data[0]


def delete_project(token: str, project_id: str) -> None:
    result = (
        get_user_client(token)
        .table("projects")
        .delete()
        .eq("id", project_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Project not found")
