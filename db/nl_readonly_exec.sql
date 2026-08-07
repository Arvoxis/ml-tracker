-- =============================================================================
-- nl_exec_readonly — the safe execution path for Natural Language Search.
--
-- The backend generates a SELECT (validated app-side), then calls this function
-- over Supabase's HTTPS API instead of opening a direct Postgres connection
-- (the direct db.<ref>.supabase.co host is IPv6-only and unreachable on many
-- networks). Security model:
--   • Forces a READ-ONLY transaction, so the query physically cannot write.
--   • Rejects anything that is not a single SELECT/WITH (defense in depth; the
--     app's safety layer already blocks writes, comments, multi-statements).
--   • 5s statement timeout.
--   • EXECUTE granted only to service_role (the backend) — never to the
--     frontend's anon / authenticated roles.
--
-- Run this ONCE in the Supabase SQL Editor.
-- =============================================================================

create or replace function public.nl_exec_readonly(query_text text)
returns setof jsonb
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout to '5000'
as $$
begin
    -- Force read-only for this call — the real write guardrail.
    set local transaction_read_only = on;

    if btrim(query_text) !~* '^(select|with)\y' then
        raise exception 'Only read-only SELECT queries are permitted';
    end if;

    return query execute format('select to_jsonb(t) from (%s) as t', query_text);
end;
$$;

-- Only the backend (service_role) may call it.
revoke all on function public.nl_exec_readonly(text) from public, anon, authenticated;
grant execute on function public.nl_exec_readonly(text) to service_role;
