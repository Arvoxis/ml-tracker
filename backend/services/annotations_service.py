"""Annotation (team comment) business logic. See API-CONTRACTS §1.10."""
from db import get_user_client
from errors import APIError


def list_annotations(token: str, run_id: str) -> list[dict]:
    rows = (
        get_user_client(token)
        .table("annotations")
        .select("*, users(name)")
        .eq("run_id", run_id)
        .order("created_at")
        .execute()
        .data
        or []
    )
    out = []
    for a in rows:
        user = a.pop("users", None)
        a["user_name"] = user["name"] if user else None
        out.append(a)
    return out


def add_annotation(token: str, run_id: str, user_id: str, comment: str) -> dict:
    result = (
        get_user_client(token)
        .table("annotations")
        .insert({"run_id": run_id, "user_id": user_id, "comment": comment})
        .execute()
    )
    if not result.data:
        raise APIError(400, "VALIDATION_ERROR", "Could not add comment")
    return result.data[0]


def delete_annotation(token: str, annotation_id: str) -> None:
    result = (
        get_user_client(token)
        .table("annotations")
        .delete()
        .eq("id", annotation_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "Annotation not found")
