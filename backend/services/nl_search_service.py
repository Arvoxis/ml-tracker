"""Natural-language search: English -> Ollama -> SQL -> safety -> execute.

The pipeline (API-CONTRACTS §1.11):
  0. Embed the question and check a vector cache of past questions (HNSW
     approximate-nearest-neighbour). On a close semantic match, reuse that
     question's SQL and skip generation entirely.
  1. Build a prompt from the DB schema + the user's question.
  2. Ask a local Ollama model to write a SQL query.
  3. SAFETY LAYER: validate it's a single read-only SELECT.
  4. Execute it through a read-only Postgres function (forced read-only
     transaction) so even a bypassed filter can't write.
  5. Return the generated SQL + the result rows, and cache the new question's
     embedding for future semantic reuse.

We always return the generated `sql`, even on rejection — the frontend shows it,
and it's the strongest moment in the demo.
"""
import re
import time

import httpx

from config import settings
from db import get_admin_client
from errors import APIError

# Compact schema shown to the model. Keep it tight and accurate — the model
# only knows what we tell it here.
SCHEMA_DESCRIPTION = """
Tables (PostgreSQL):
  projects(id uuid, user_id uuid, name text, domain text, created_at timestamptz)
  experiments(id uuid, project_id uuid, name text, goal_metric text, created_at timestamptz)
  runs(id uuid, experiment_id uuid, user_id uuid, parent_run_id uuid, name text,
       status text, parameters jsonb, memory_mb numeric, duration_seconds numeric,
       started_at timestamptz, ended_at timestamptz, created_at timestamptz)
  metrics(id uuid, run_id uuid, epoch int, metric_name text, metric_value numeric)
  scores(run_id uuid, composite_score numeric, accuracy_score numeric,
         speed_score numeric, memory_score numeric)
  alerts(id uuid, run_id uuid, experiment_id uuid, alert_type text, message text,
         dismissed_at timestamptz, created_at timestamptz)
  graveyard(run_id uuid, failure_reason text, archived_at timestamptz)
  annotations(id uuid, run_id uuid, comment text, created_at timestamptz)

Notes:
  - runs.status in ('pending','running','completed','failed','archived').
  - A run's accuracy is metrics.metric_value where metric_name='accuracy'
    (latest epoch is the final accuracy).
  - accuracy and all *_score columns are FRACTIONS between 0 and 1
    (0.85 means 85%). So "accuracy above 85%" means metric_value > 0.85.
  - A run is "rogue" if it has a row in alerts with alert_type='rogue_run'.
  - runs.parameters is JSONB, e.g. parameters->>'learning_rate'.
  - A run's composite score is scores.composite_score.
"""

# Statements that must never appear (word-boundary matched).
_FORBIDDEN = re.compile(
    r"\b(insert|update|delete|drop|alter|truncate|grant|revoke|create|replace|"
    r"comment|copy|call|do|merge|vacuum|analyze|reindex|refresh|set|lock)\b",
    re.IGNORECASE,
)
_SQL_FENCE = re.compile(r"```(?:sql)?\s*(.*?)\s*```", re.DOTALL | re.IGNORECASE)


def _build_prompt(question: str) -> str:
    return (
        "You are a PostgreSQL expert. Convert the user's question into ONE "
        "read-only SQL SELECT query for the schema below.\n"
        "Rules: return ONLY the SQL, no explanation, no markdown, no semicolon. "
        "Use SELECT only. Never modify data.\n\n"
        f"{SCHEMA_DESCRIPTION}\n"
        f"Question: {question}\n\nSQL:"
    )


def _call_ollama(prompt: str) -> str:
    payload = {"model": settings.ollama_model, "prompt": prompt, "stream": False}
    if settings.ollama_num_gpu is not None:
        payload["options"] = {"num_gpu": settings.ollama_num_gpu}
    try:
        resp = httpx.post(
            f"{settings.ollama_host}/api/generate", json=payload, timeout=120
        )
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        raise APIError(503, "LLM_UNAVAILABLE", f"Ollama unreachable: {exc}") from exc
    return resp.json().get("response", "")


def _extract_sql(raw: str) -> str:
    fenced = _SQL_FENCE.search(raw)
    return (fenced.group(1) if fenced else raw).strip()


def validate_sql(sql: str) -> str:
    """The safety layer. Raises UNSAFE_SQL (with the sql attached) on anything
    that is not a single read-only SELECT."""
    s = sql.strip().rstrip(";").strip()

    def reject(reason: str):
        raise APIError(400, "UNSAFE_SQL", reason, extra={"sql": s})

    if not s:
        reject("The model returned an empty query.")
    if ";" in s:
        reject("Multiple statements are not allowed.")
    if "--" in s or "/*" in s:
        reject("SQL comments are not allowed.")
    low = s.lower()
    if not (low.startswith("select") or low.startswith("with")):
        reject("Only SELECT queries are allowed.")
    if _FORBIDDEN.search(s):
        reject("Query contains a forbidden (non-read-only) keyword.")
    return s


def _ensure_limit(sql: str, cap: int = 200) -> str:
    return sql if re.search(r"\blimit\b", sql, re.IGNORECASE) else f"{sql} LIMIT {cap}"


def _execute_readonly(sql: str) -> tuple[list[str], list[list]]:
    """Run the validated SELECT through the `nl_exec_readonly` Postgres function
    over Supabase's HTTPS API (see db/nl_readonly_exec.sql). That SECURITY
    DEFINER function forces a read-only transaction, so the query physically
    cannot write — belt-and-braces with the app-side safety layer. Going over
    the HTTPS API means NL search needs no direct DB port or pooler connection
    string (the direct host is IPv6-only and unreachable here)."""
    try:
        resp = get_admin_client().rpc("nl_exec_readonly", {"query_text": sql}).execute()
    except Exception as exc:
        msg = str(exc)
        # Function not installed yet -> guide the operator; otherwise the model's
        # query itself failed (e.g. a bad column name).
        if "nl_exec_readonly" in msg and (
            "does not exist" in msg or "schema cache" in msg or "could not find" in msg.lower()
        ):
            raise APIError(
                503, "SQL_EXEC_UNAVAILABLE",
                "Read-only query function is not installed — run db/nl_readonly_exec.sql",
                extra={"sql": sql},
            ) from exc
        raise APIError(
            400, "SQL_EXEC_FAILED",
            f"The generated query failed to execute: {msg}", extra={"sql": sql},
        ) from exc

    # The function returns `setof jsonb` — one JSON object per row. Column order
    # comes from the first row's keys.
    data = resp.data or []
    columns = list(data[0].keys()) if data else []
    rows = [[row.get(c) for c in columns] for row in data]
    return columns, rows


# Cosine similarity at or above this reuses a past query's SQL instead of
# re-generating it with the LLM.
_SIMILARITY_THRESHOLD = 0.95


def _embed(question: str) -> list[float] | None:
    """Best-effort embedding of the question via the local model. Returns None
    if the embedder is unavailable — search still works, just without the cache.
    Passes num_gpu like the generation call so CPU mode is honoured (the GPU
    path crashes with a CUDA kernel error on this hardware)."""
    payload = {"model": settings.ollama_embed_model, "prompt": question}
    if settings.ollama_num_gpu is not None:
        payload["options"] = {"num_gpu": settings.ollama_num_gpu}
    try:
        resp = httpx.post(
            f"{settings.ollama_host}/api/embeddings", json=payload, timeout=30
        )
        resp.raise_for_status()
        return resp.json()["embedding"]
    except Exception:
        return None


def _vec_literal(embedding: list[float]) -> str:
    """pgvector text literal, e.g. '[0.1,0.2,...]' — robust to send over HTTP."""
    return "[" + ",".join(repr(float(x)) for x in embedding) + "]"


def _find_similar(embedding: list[float]) -> dict | None:
    """Semantic cache lookup: ask the DB for the nearest past question via the
    HNSW vector index (see db/nl_semantic_cache.sql). Returns the cached row if
    its cosine similarity clears the threshold, else None. Best-effort: if the
    match function isn't installed we simply regenerate."""
    try:
        rows = (
            get_admin_client()
            .rpc("match_nl_query", {"query_embedding": _vec_literal(embedding), "match_count": 1})
            .execute()
            .data
            or []
        )
        if rows and (rows[0].get("similarity") or 0) >= _SIMILARITY_THRESHOLD:
            return rows[0]
    except Exception:
        pass
    return None


def _cache(question: str, embedding: list[float], sql: str) -> None:
    """Store the question, its embedding and the generated SQL for future reuse."""
    try:
        get_admin_client().table("nl_query_cache").insert(
            {
                "query_text": question,
                "embedding": _vec_literal(embedding),
                "generated_sql": sql,
            }
        ).execute()
    except Exception:
        pass  # caching failures must not break the search itself


def nl_search(question: str) -> dict:
    started = time.perf_counter()

    # 0. Semantic cache: embed the question and look for a close past match.
    embedding = _embed(question)
    cache_hit = False
    sql = None
    if embedding is not None:
        similar = _find_similar(embedding)
        if similar is not None:
            sql = similar["generated_sql"]  # reuse — skip the (slow) LLM call
            cache_hit = True

    # 1-3. On a miss, generate + validate fresh.
    if sql is None:
        raw = _call_ollama(_build_prompt(question))
        sql = _ensure_limit(validate_sql(_extract_sql(raw)))

    # 4. Execute read-only.
    columns, rows = _execute_readonly(sql)
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    # 5. Cache only freshly generated queries (not reused ones).
    if not cache_hit and embedding is not None:
        _cache(question, embedding, sql)

    return {
        "question": question,
        "sql": sql,
        "columns": columns,
        "rows": rows,
        "row_count": len(rows),
        "execution_ms": elapsed_ms,
        "cache_hit": cache_hit,
    }


def history(limit: int = 20) -> list[dict]:
    return (
        get_admin_client()
        .table("nl_query_cache")
        .select("id, query_text, generated_sql, executed_at")
        .order("executed_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )
