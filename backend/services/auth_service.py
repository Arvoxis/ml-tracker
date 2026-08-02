"""Auth business logic — wraps Supabase Auth + our `users` profile table.

Flow:
  register → Supabase Auth creates the account (auth.users) → we insert the
             matching profile row into public.users (same UUID) → return token.
  login    → Supabase Auth verifies the password and issues the JWT → we fetch
             the profile → return both.
  profile  → read the user's own row (RLS-scoped, via their token).
"""
from db import get_admin_client, get_anon_client, get_user_client
from errors import APIError
from schemas.user import LoginRequest, RegisterRequest


def register_user(body: RegisterRequest) -> dict:
    anon = get_anon_client()

    # 1. Create the auth account (Supabase hashes the password, issues a JWT).
    try:
        result = anon.auth.sign_up({"email": body.email, "password": body.password})
    except Exception as exc:  # gotrue raises on duplicate email, weak password, etc.
        raise APIError(400, "VALIDATION_ERROR", f"Sign up failed: {exc}") from exc

    if result.user is None:
        raise APIError(400, "VALIDATION_ERROR", "Sign up failed")

    user_id = result.user.id

    # 2. Create the profile row (public.users) with the SAME id as auth.users.
    #    Use the admin client: this is a trusted server-side step during signup.
    get_admin_client().table("users").insert(
        {
            "id": user_id,
            "name": body.name,
            "email": body.email,
            "role": body.role.value,
        }
    ).execute()

    # 3. If email confirmation is off, sign_up returns a session with the token.
    access_token = result.session.access_token if result.session else None

    return {
        "user": {
            "id": user_id,
            "name": body.name,
            "email": body.email,
            "role": body.role.value,
        },
        "access_token": access_token,
    }


def login_user(body: LoginRequest) -> dict:
    anon = get_anon_client()

    try:
        result = anon.auth.sign_in_with_password(
            {"email": body.email, "password": body.password}
        )
    except Exception as exc:
        raise APIError(401, "UNAUTHENTICATED", "Invalid email or password") from exc

    if result.session is None or result.user is None:
        raise APIError(401, "UNAUTHENTICATED", "Invalid email or password")

    token = result.session.access_token

    # Fetch the profile row for name/role. Admin client is fine here (read-only).
    profile = (
        get_admin_client()
        .table("users")
        .select("*")
        .eq("id", result.user.id)
        .single()
        .execute()
    )

    return {"user": profile.data, "access_token": token}


def get_profile(user_id: str, token: str) -> dict:
    # Read via the user's own token so RLS confirms they can see their row.
    result = (
        get_user_client(token)
        .table("users")
        .select("*")
        .eq("id", user_id)
        .execute()
    )
    if not result.data:
        raise APIError(404, "NOT_FOUND", "User profile not found")
    return result.data[0]
