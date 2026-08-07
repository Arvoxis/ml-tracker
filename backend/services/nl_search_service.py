"""Natural-language search: English -> Ollama -> SQL -> safety -> execute.

The pipeline (API-CONTRACTS §1.11):
  1. Build a prompt from the DB schema + the user's question.
  2. Ask a local Ollama model to write a SQL query.
  3. SAFETY LAYER: validate it's a single read-only SELECT.
  4. Execute it through a READ-ONLY Postgres role (belt-and-braces: even a
     bypassed filter can't write).
  5. Return the generated SQL + the result rows, and cache the query embedding.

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
    over Supabase's HTTPS API (see db/nl_readonly_exec.sql). That function is
    SECURITY DEFINER owned by the read-only `nl_readonly` role, so the query
    physically cannot write — belt-and-braces with the app-side safety layer.
    Going over the HTTPS API means NL search needs no direct DB port or pooler
    connection string (the direct host is IPv6-only and unreachable here)."""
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


def _embed_and_cache(question: str, sql: str) -> None:
    """Best-effort: store the query + its embedding for history / future reuse."""
    try:
        resp = httpx.post(
            f"{settings.ollama_host}/api/embeddings",
            json={"model": settings.ollama_embed_model, "prompt": question},
            timeout=30,
        )
        resp.raise_for_status()
        embedding = resp.json()["embedding"]
        get_admin_client().table("nl_query_cache").insert(
            {"query_text": question, "embedding": embedding, "generated_sql": sql}
        ).execute()
    except Exception:
        pass  # caching failures must not break the search itself


def nl_search(question: str) -> dict:
    started = time.perf_counter()
    raw = _call_ollama(_build_prompt(question))
    sql = _ensure_limit(validate_sql(_extract_sql(raw)))
    columns, rows = _execute_readonly(sql)
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    _embed_and_cache(question, sql)

    return {
        "question": question,
        "sql": sql,
        "columns": columns,
        "rows": rows,
        "row_count": len(rows),
        "execution_ms": elapsed_ms,
        "cache_hit": False,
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
