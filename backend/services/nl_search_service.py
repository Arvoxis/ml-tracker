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
import psycopg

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
    if not settings.database_url_readonly:
        raise APIError(
            503, "SQL_EXEC_UNAVAILABLE", "Read-only DB connection is not configured"
        )
    # read_only=True + a statement timeout are the DB-level guardrails.
    try:
        with psycopg.connect(settings.database_url_readonly, connect_timeout=10) as conn:
            conn.read_only = True
            with conn.cursor() as cur:
                cur.execute("SET statement_timeout = '5000'")
                cur.execute(sql)
                columns = [d.name for d in cur.description] if cur.description else []
                rows = [list(r) for r in cur.fetchall()]
        return columns, rows
    except psycopg.OperationalError as exc:
        # Configured but unreachable (e.g. the IPv6-only direct host, or the DB
        # is down). Fail cleanly instead of a raw 500 so the UI shows the SQL.
        raise APIError(
            503, "SQL_EXEC_UNAVAILABLE",
            f"Could not reach the read-only database: {exc}", extra={"sql": sql},
        ) from exc
    except psycopg.Error as exc:
        # The generated SQL was valid syntax to us but the DB rejected it.
        raise APIError(
            400, "SQL_EXEC_FAILED",
            f"The generated query failed to execute: {exc}", extra={"sql": sql},
        ) from exc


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
