"""Supabase client factories.

There are two ways to talk to the database, and picking the right one is a
SECURITY decision, not a convenience:

  get_admin_client()  – uses the SERVICE ROLE key. It BYPASSES Row-Level
                        Security entirely. Use only for trusted server-side
                        work that a user could not (or should not) do as
                        themselves — e.g. reading config, admin dashboards.

  get_user_client(t)  – uses the ANON key plus the caller's JWT, so every
                        query runs AS THAT USER and Suyash's RLS policies
                        apply. This is the DEFAULT for anything done on behalf
                        of a logged-in user. Using the admin client here would
                        silently defeat all of the database's access control.

Both are created lazily (only when first called) so the app can boot and serve
/docs before the Supabase keys exist.
"""
from functools import lru_cache

from supabase import Client, create_client

from config import settings


@lru_cache
def get_admin_client() -> Client:
    """Service-role client. Bypasses RLS — reach for get_user_client instead
    whenever you're acting for a specific logged-in user."""
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


@lru_cache
def get_anon_client() -> Client:
    """Plain anon client with no user attached. Used for the public auth flow
    (sign up / sign in), before a user has a token."""
    return create_client(settings.supabase_url, settings.supabase_anon_key)


def get_user_client(access_token: str) -> Client:
    """Client scoped to the user's JWT so RLS applies as that user."""
    client = create_client(settings.supabase_url, settings.supabase_anon_key)
    # Attach the user's token to PostgREST calls → auth.uid() resolves to them.
    client.postgrest.auth(access_token)
    return client
