# API & DB Contracts — v2 (locked to merged schema)

**The shared source of truth between all three layers.** This version matches `db/schema.sql` as merged to `main` (11 tables).

> **If you change anything here, tell the team the same day.** A silent contract change is the single most common way a 3-person project breaks.

- **Person B ↔ Person C** agree on the REST endpoints — §1
- **Person A ↔ Person B** agree on stored procedures & triggers — §2 / §3

Status: 🔴 not started · 🟡 in progress · 🟢 done

> **DB layer is built** (as of 2026-07-26): all §2 procedures and §3 triggers are merged and match this contract. Backend endpoints (§1) are being implemented — auth + projects first.

---

## 0. Conventions (read first)

**Base URL:** `http://localhost:8000/api`

**Auth:** every route except `/auth/*` and `/health` requires
`Authorization: Bearer <supabase-jwt>`

**IDs are UUID strings.** Every `id`, `run_id`, `user_id`, etc. is a UUID like
`"3fa85f64-5717-4562-b3fc-2c963f66afa6"` — a **string** in JSON, never a number.
(The schema uses `UUID` primary keys, not integers.)

**Timestamps:** ISO 8601 UTC — `"2026-07-25T14:32:05Z"`.

**Naming:** `snake_case` in all JSON, matching the DB columns exactly. No camelCase anywhere.

**Numbers:** metric values, scores, weights are JSON numbers, never strings.

**Lists:** collection endpoints return a bare array, not a wrapper object.

**`user_id` is never sent by the client** — the backend reads it from the JWT.

---

## 1. REST endpoints (Person B ↔ Person C)

### 1.1 Health
| Method | Path | Auth | Status |
|---|---|---|---|
| GET | `/health` | no | 🔴 |
```json
{ "status": "ok", "db": "connected" }
```

---

### 1.2 Auth
| Method | Path | Auth | Status |
|---|---|---|---|
| POST | `/auth/register` | no | 🔴 |
| POST | `/auth/login` | no | 🔴 |
| GET | `/auth/me` | yes | 🔴 |

```json
// POST /auth/register  request
{ "name": "Rakshit", "email": "r@example.com", "password": "...", "role": "researcher" }
// 201 response
{ "user": { "id": "uuid", "name": "Rakshit", "email": "r@example.com", "role": "researcher" },
  "access_token": "eyJ...", "token_type": "bearer" }
```
`POST /auth/login` → `{email, password}` → same response shape.
`GET /auth/me` → the current user object (used by frontend on load to restore session).

> `role` is `researcher` or `admin` (lowercase — matches the DB CHECK).

---

### 1.3 Projects
| Method | Path | Status |
|---|---|---|
| GET | `/projects` | 🔴 |
| POST | `/projects` | 🔴 |
| GET | `/projects/{id}` | 🔴 |
| PATCH | `/projects/{id}` | 🔴 |
| DELETE | `/projects/{id}` | 🔴 |

```json
// GET /projects → 200
[ { "id": "uuid", "name": "Spam Classifier", "description": "...", "domain": "NLP",
    "experiment_count": 3, "created_at": "..." } ]

// POST /projects → 201   request:
{ "name": "Spam Classifier", "description": "...", "domain": "NLP" }
```

---

### 1.4 Experiments
| Method | Path | Status |
|---|---|---|
| GET | `/experiments?project_id={uuid}` | 🔴 |
| POST | `/experiments` | 🔴 |
| GET | `/experiments/{id}` | 🔴 |
| GET | `/experiments/{id}/weights` | 🔴 |
| PUT | `/experiments/{id}/weights` | 🔴 |

```json
// GET /experiments?project_id=uuid → 200
[ { "id": "uuid", "project_id": "uuid", "name": "BERT baseline",
    "goal_metric": "accuracy", "run_count": 24, "created_at": "..." } ]

// POST /experiments → 201   request:
{ "project_id": "uuid", "name": "BERT baseline", "description": "...", "goal_metric": "accuracy" }
```

**Weights** — three fixed fields (matches the `metric_weights` table), must sum to 1.0:
```json
// GET /experiments/{id}/weights → 200
{ "accuracy_weight": 0.600, "speed_weight": 0.250, "memory_weight": 0.150 }

// PUT /experiments/{id}/weights → 200    ← the live-rerank demo moment
// request:
{ "accuracy_weight": 0.700, "speed_weight": 0.200, "memory_weight": 0.100 }
// response:
{ "ok": true, "runs_rescored": 24 }
```
> Backend validates the three weights sum to 1.0 (±0.001) → else `422`.
> This endpoint calls `recalculate_leaderboard` and **must re-score the whole experiment**
> before returning (speed/memory scores are normalised across runs), so the frontend
> can immediately re-fetch the leaderboard and show it re-ranked.

---

### 1.5 Runs
| Method | Path | Status |
|---|---|---|
| POST | `/runs/check-dna` | 🔴 |
| POST | `/runs` | 🔴 |
| GET | `/runs?experiment_id={uuid}&status=&is_rogue=` | 🔴 |
| GET | `/runs/{id}` | 🔴 |
| POST | `/runs/{id}/metrics` | 🔴 |
| PATCH | `/runs/{id}/complete` | 🔴 |
| PATCH | `/runs/{id}/fail` | 🔴 |

**POST `/runs/check-dna`** — called **before** creating a run (USP 4). Warns, never blocks.
```json
// request
{ "experiment_id": "uuid", "parameters": { "learning_rate": 0.01, "batch_size": 32, "epochs": 10 } }
// 200 — no duplicate
{ "duplicate": false, "dna_hash": "a3f9...", "original_run": null }
// 200 — duplicate found
{ "duplicate": true, "dna_hash": "a3f9...",
  "original_run": { "id": "uuid", "created_at": "...", "status": "completed",
                    "composite_score": 0.8871 } }
```

**POST `/runs`** → 201. Params go in as a JSONB object (matches `runs.parameters`).
```json
// request
{ "experiment_id": "uuid", "name": "lr sweep #12",
  "parameters": { "learning_rate": 0.01, "batch_size": 32, "epochs": 10 },
  "parent_run_id": null }
// response
{ "id": "uuid", "status": "pending", "dna_hash": "a3f9...", "created_at": "..." }
```

**GET `/runs?experiment_id=uuid`** → 200
```json
[ { "id": "uuid", "name": "lr sweep #12", "status": "completed",
    "parameters": { "learning_rate": 0.01, "batch_size": 32 },
    "latest_metrics": { "accuracy": 0.912, "loss": 0.31 },   // latest value per metric_name
    "composite_score": 0.8871,                                 // from scores table, null if unscored
    "duration_seconds": 412.5, "memory_mb": 1840.0,
    "is_rogue": false, "parent_run_id": null, "created_at": "..." } ]
```
> `is_rogue` — the schema stores rogue state via the `alerts` table (`alert_type='rogue_run'`),
> not a column on `runs`. Backend derives this boolean by checking for a rogue alert.
> (If Person A later adds a `runs.is_rogue` column, drop the derivation — log as an open question.)

**GET `/runs/{id}`** → 200 — everything above plus history and detail:
```json
{ "id": "uuid", "...": "...",
  "metric_history": [
    { "metric_name": "accuracy", "points": [ {"epoch":1,"value":0.61}, {"epoch":2,"value":0.78} ] } ],
  "score": { "composite_score": 0.8871, "accuracy_score": 0.91, "speed_score": 0.80,
             "memory_score": 0.72, "weights_snapshot": {"accuracy":0.6,"speed":0.25,"memory":0.15} },
  "alerts": [ { "id": "uuid", "alert_type": "accuracy_regression", "message": "...",
                "dismissed_at": null } ],
  "annotation_count": 3,
  "graveyard": null }
```

**POST `/runs/{id}/metrics`** → 201 — *the alert trigger fires here.* Long-format (matches `metrics`).
```json
// request (single or array for batch)
{ "epoch": 10, "metric_name": "accuracy", "metric_value": 0.912 }
// response
{ "ok": true, "metric_id": "uuid" }
```
> Backend never creates alerts — the DB trigger does after this insert.

**PATCH `/runs/{id}/complete`** → 200 — *scoring + rogue detection fire here.*
```json
// request
{ "memory_mb": 1840.0 }   // peak memory logged on completion
// response
{ "ok": true, "status": "completed", "composite_score": 0.8871, "is_rogue": false }
```
> Backend sets `ended_at`/`duration_seconds`, marks `completed`; DB scores the run
> (and re-scores the experiment) and evaluates the rogue trigger.

**PATCH `/runs/{id}/fail`** → 200 — archives to graveyard (USP 1).
```json
// request
{ "failure_reason": "Loss diverged to NaN at epoch 4" }
// response
{ "ok": true, "status": "failed", "archived_at": "..." }
```

---

### 1.6 Comparison (USP 5)
| Method | Path | Status |
|---|---|---|
| GET | `/runs/compare?a={uuid}&b={uuid}` | 🔴 |

```json
{
  "run_a": { "id": "uuid", "name": "baseline", "status": "completed",
             "composite_score": 0.8871, "duration_seconds": 412.5 },
  "run_b": { "id": "uuid", "name": "lr sweep", "status": "completed",
             "composite_score": 0.9102, "duration_seconds": 388.2 },
  "parameters": [
    { "key": "learning_rate", "a": 0.01, "b": 0.001, "differs": true  },
    { "key": "batch_size",    "a": 32,   "b": 32,    "differs": false },
    { "key": "dropout",       "a": null, "b": 0.3,   "differs": true  }
  ],
  "metrics": [
    { "key": "accuracy", "a": 0.912, "b": 0.934, "differs": true, "delta": 0.022 }
  ]
}
```
> Keys in only one run appear with `null` on the other side, `differs: true`. Frontend renders
> `null` as "—". `metrics` compares the **latest value per metric_name**. `delta` = `b - a`.

---

### 1.7 Leaderboard (USP 3)
| Method | Path | Status |
|---|---|---|
| GET | `/leaderboard/{experiment_id}` | 🔴 |

```json
[ { "rank": 1, "run_id": "uuid", "run_name": "lr sweep #12",
    "composite_score": 0.9102,
    "accuracy_score": 0.93, "speed_score": 0.81, "memory_score": 0.72,
    "duration_seconds": 388.2, "is_rogue": false } ]
```
> Reads `leaderboard_view`, a **materialised** view over `scores` (`db/views.sql`), refreshed
> by `recalculate_leaderboard`. Rank ascending (1 = best). `completed` runs only.

---

### 1.8 Alerts (USP 2)
| Method | Path | Status |
|---|---|---|
| GET | `/alerts?active=true&experiment_id=` | 🔴 |
| PATCH | `/alerts/{id}/dismiss` | 🔴 |
| PATCH | `/alerts/dismiss-all` | 🔴 |

```json
[ { "id": "uuid", "run_id": "uuid", "experiment_id": "uuid", "run_name": "lr sweep #12",
    "alert_type": "accuracy_regression",
    "message": "Accuracy 0.87 is below your personal best of 0.94",
    "dismissed_at": null, "created_at": "..." } ]
```
> `active=true` filters `dismissed_at IS NULL`. Dismiss sets `dismissed_at = now()`.
> Frontend also subscribes to Supabase real-time on `alerts` for live push — same shape.
> `alert_type`: `accuracy_regression | duration_anomaly | duplicate_dna | rogue_run`.

---

### 1.9 Graveyard & Revival (USP 1)
| Method | Path | Status |
|---|---|---|
| GET | `/graveyard?experiment_id=` | 🔴 |
| PATCH | `/graveyard/{run_id}` | 🔴 |
| POST | `/graveyard/{run_id}/revive` | 🔴 |
| GET | `/runs/{id}/lineage` | 🔴 |

```json
// GET /graveyard → 200
[ { "run_id": "uuid", "run_name": "big batch attempt",
    "failure_reason": "CUDA out of memory", "archived_at": "...",
    "parameters": { "batch_size": 512 } } ]

// PATCH /graveyard/{run_id}  — user edits the failure reason later
{ "failure_reason": "OOM at batch_size 512" }

// POST /graveyard/{run_id}/revive → 201
{ "new_run_id": "uuid", "parent_run_id": "uuid", "status": "pending" }

// GET /runs/{id}/lineage → 200   ← recursive CTE, rendered as the Family Tree
{ "root": { "run_id": "uuid", "name": "original", "status": "failed", "depth": 0,
    "children": [
      { "run_id": "uuid", "name": "retry 1", "status": "failed", "depth": 1,
        "children": [
          { "run_id": "uuid", "name": "retry 2", "status": "pending", "depth": 2, "children": [] }
        ] } ] } }
```
> Lineage returns the **whole tree from the root ancestor**. The recursive CTE returns
> flat rows with a `depth` column; **Person B nests them** into this tree before responding.
> Revival state is derived from `runs.parent_run_id` (schema has no `is_revived` flag).

---

### 1.10 Annotations (USP 6)
| Method | Path | Status |
|---|---|---|
| GET | `/runs/{id}/annotations` | 🔴 |
| POST | `/runs/{id}/annotations` | 🔴 |
| DELETE | `/annotations/{id}` | 🔴 |

```json
[ { "id": "uuid", "run_id": "uuid", "user_id": "uuid", "user_name": "Rakshit",
    "comment": "The LR drop at epoch 6 is what fixed this.", "created_at": "..." } ]
```
> Flat list ordered by `created_at`. Schema has no threading (`parent_id`) — comments are flat.

---

### 1.11 Natural Language Search (USP 7)
| Method | Path | Status |
|---|---|---|
| POST | `/nl-search` | 🔴 |
| GET | `/nl-search/history` | 🔴 |

```json
// POST /nl-search  request
{ "question": "Show me all runs from the last 7 days where accuracy was above 85% and not rogue" }

// 200 response
{ "question": "...",
  "sql": "SELECT r.id, r.name ... FROM runs r ...",
  "columns": ["id", "name", "accuracy"],
  "rows": [ ["uuid", "lr sweep #12", 0.934] ],
  "row_count": 1,
  "execution_ms": 42,
  "cache_hit": false }

// 400 — blocked by the safety layer
{ "detail": "Generated query was not read-only and has been blocked.",
  "code": "UNSAFE_SQL", "sql": "DELETE FROM runs" }
```
> Always return `sql`, even on rejection — the frontend displays it (best demo moment).
> `rows` is arrays-of-arrays aligned to `columns`, so any result renders in one generic table.
> `cache_hit` = true when a semantically-similar prior query was reused from `nl_query_cache`.
> **Safety layer (Person B):** must be `SELECT`-only, reject DROP/DELETE/UPDATE/INSERT/ALTER/
> TRUNCATE/GRANT, reject `;` and comment markers, and **execute via a read-only DB role**.

---

## 2. Stored procedures (Person A ↔ Person B)

Called by Person B via `supabase.rpc(name, params)`. **Parameter names must match exactly.**
All ID params are `uuid`.

| Procedure | Parameters | Returns | Called from | Status |
|---|---|---|---|---|
| `check_parameter_dna` | `p_experiment_id uuid, p_parameters jsonb` | `table(dna_hash text, duplicate boolean, run_id uuid, created_at timestamptz, composite_score numeric)` | `POST /runs/check-dna` | 🟢 built |
| `calculate_experiment_scores` | `p_experiment_id uuid` | `integer` (rows rescored) | `PATCH /runs/{id}/complete`, `PUT .../weights` | 🟢 built |
| `recalculate_leaderboard` | `p_experiment_id uuid` | `integer` | `PUT /experiments/{id}/weights` | 🟢 built |
| `revive_run` | `p_run_id uuid, p_user_id uuid` | `uuid` (new run id) | `POST /graveyard/{id}/revive` | 🟢 built |
| `get_run_lineage` | `p_run_id uuid` | `table(run_id uuid, parent_run_id uuid, name text, status text, depth integer)` | `GET /runs/{id}/lineage` | 🟢 built |
| `compare_runs` | `p_run_a uuid, p_run_b uuid` | `table(kind text, key text, value_a jsonb, value_b jsonb, differs boolean)` | `GET /runs/compare` | 🟢 built |

> ✅ All 6 procedures merged (`db/procedures.sql`) with names/params matching this table exactly.

**Notes**
- Scoring re-scores the **whole experiment** (speed/memory are normalised across runs), not one run.
- `get_run_lineage` returns flat rows + `depth`; Person B nests them into the tree JSON.
- `compare_runs` returns one row per key with `kind` = `'param'` or `'metric'`; Person B splits into the two arrays.

---

## 3. Triggers (Person A — Person B must know when these fire)

| Trigger | Table | Fires | Effect | Status |
|---|---|---|---|---|
| `trg_dna_check` | `runs` | BEFORE INSERT | computes `dna_hash` from `parameters` (in DB) + inserts `duplicate_dna` alert if match | 🟡 fix in progress |
| `trg_alert_engine` | `metrics` | AFTER INSERT (accuracy) | accuracy regression, duration anomaly, epoch-drop → `alerts` | 🟢 built |
| `trg_rogue_run_detector` | `runs` | AFTER UPDATE → `completed` | z-score over experiment; `rogue_run` alert if ≥3σ | 🟢 built |
| `trg_auto_archive` | `runs` | AFTER UPDATE → `failed` | inserts a `graveyard` row | 🟢 built |
| `trg_score_trigger` | `runs` | AFTER UPDATE → `completed` | calls `calculate_experiment_scores` | 🟢 built |

> **Person B: your API never creates alerts, graveyard rows, scores, or rogue flags.**
> You change a run's state; the database reacts. If you're writing that logic in Python, stop.
>
> **DNA hashing (resolved — ADR-006):** the DB computes the hash. `POST /runs` sends only
> `parameters`, **never a `dna_hash`**. `trg_dna_check` is being updated to compute
> `NEW.dna_hash` from `NEW.parameters` so it matches `check_parameter_dna` (both Postgres).
> Do **not** hash parameters in Python — it produces a different string and breaks matching.

---

## 4. Enums (shared vocabulary — all lowercase, match the DB)

```
role         researcher | admin
run status   pending | running | completed | failed | archived
alert_type   accuracy_regression | duration_anomaly | duplicate_dna | rogue_run
```
> Person C: hardcode these in a constants file.

---

## 5. Errors

Every non-2xx response:
```json
{ "detail": "Human readable message", "code": "MACHINE_CODE" }
```

| Situation | HTTP | `code` |
|---|---|---|
| Validation / bad body / weights ≠ 1.0 | 422 | `VALIDATION_ERROR` |
| Missing or invalid JWT | 401 | `UNAUTHENTICATED` |
| Accessing another user's data | 403 | `FORBIDDEN` |
| Resource not found | 404 | `NOT_FOUND` |
| Duplicate name / already revived | 409 | `CONFLICT` |
| NL search produced unsafe SQL | 400 | `UNSAFE_SQL` |
| Ollama unreachable | 503 | `LLM_UNAVAILABLE` |
| Unexpected | 500 | `INTERNAL_ERROR` |

> RLS returns empty rather than erroring. If a row isn't found and the user is authenticated,
> default to **404** (don't leak whether someone else's resource exists).

---

## 6. Open questions (decide, then update this file)

1. **Embedding model** — schema uses `vector(768)` for `nomic-embed-text`. Confirm before Week 4.
2. ~~**DNA hashing** — backend vs DB.~~ ✅ **Resolved (ADR-006): DB computes it.** `POST /runs` sends only `parameters`.
3. **`is_rogue`** — currently derived from a `rogue_run` alert. Add a `runs.is_rogue` column instead? Cleaner if yes.
4. **NL history** — `nl_query_cache` has no `user_id`, so `/nl-search/history` is global, not per-user. Intended?

## 7. Change log
| Date | Change |
|---|---|
| 2026-07-25 | v2 — reconciled to merged 11-table schema (UUIDs, long metrics, scores table, dismiss model) |
| 2026-07-26 | §2 procedures + §3 triggers marked built (DB layer merged); DNA hashing resolved to DB (ADR-006) |
