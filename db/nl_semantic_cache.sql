-- =============================================================================
-- match_nl_query — semantic reuse for Natural Language Search.
--
-- Before generating SQL with the LLM, the backend embeds the question and calls
-- this function, which finds the most semantically similar PAST question in
-- nl_query_cache using the HNSW vector index (approximate nearest neighbour).
-- If the cosine similarity clears the backend's threshold, the cached SQL is
-- reused and the (slow) LLM call is skipped entirely.
--
-- Assumes nl_query_cache(query_text text, embedding vector(768),
-- generated_sql text, ...) exists with an HNSW index on `embedding`.
-- The embedding is passed as a text literal (e.g. '[0.1,0.2,...]') and cast to
-- vector, which is the most robust form to send over the HTTPS API.
--
-- Run this ONCE in the Supabase SQL Editor.
-- =============================================================================

create or replace function public.match_nl_query(
    query_embedding text,
    match_count int default 1
)
returns table(query_text text, generated_sql text, similarity float)
language sql
stable
as $$
    select
        c.query_text,
        c.generated_sql,
        1 - (c.embedding <=> query_embedding::vector) as similarity
    from public.nl_query_cache c
    where c.embedding is not null
    order by c.embedding <=> query_embedding::vector
    limit match_count;
$$;

-- Only the backend (service_role) may call it.
revoke all on function public.match_nl_query(text, int) from public, anon, authenticated;
grant execute on function public.match_nl_query(text, int) to service_role;
