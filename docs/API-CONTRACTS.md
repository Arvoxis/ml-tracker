# API & DB Contracts

**This is the shared source of truth between all three layers. Lock it in Week 1.**

If you change anything in this file, tell the team the same day. A silent contract change is the #1 way a 3-person project breaks.

- Person B ↔ Person C agree on the **REST endpoints** (section 1)
- Person A ↔ Person B agree on the **stored procedures** (section 2)

Status legend: 🔴 not started · 🟡 in progress · 🟢 done

---

## 1. REST endpoints (Person B ↔ Person C)

Base URL: `http://localhost:8000/api`
All protected routes require header: `Authorization: Bearer <supabase-jwt>`

### Auth
| Method | Path | Body | Returns | Status |
|--------|------|------|---------|--------|
| POST | `/auth/register` | `{name, email, password, role}` | `{user, access_token}` | 🔴 |
| POST | `/auth/login` | `{email, password}` | `{user, access_token}` | 🔴 |

### Projects
| Method | Path | Body | Returns | Status |
|--------|------|------|---------|--------|
| GET | `/projects` | — | `[{id, name, description, domain, created_at}]` | 🔴 |
| POST | `/projects` | `{name, description, domain}` | `{id, ...}` | 🔴 |

### Experiments
| Method | Path | Body | Returns | Status |
|--------|------|------|---------|--------|
| GET | `/experiments?project_id=` | — | `[{id, name, goal_metric, ...}]` | 🔴 |
| POST | `/experiments` | `{project_id, name, goal_metric, description}` | `{id, ...}` | 🔴 |
| PUT | `/experiments/{id}/weights` | `{weights: {accuracy: 0.6, ...}}` | `{ok, recalculated}` | 🔴 |

### Runs
| Method | Path | Body | Returns | Status |
|--------|------|------|---------|--------|
| POST | `/runs/check-dna` | `{experiment_id, params}` | `{duplicate: bool, original_run?: {id, date, result}}` | 🔴 |
| POST | `/runs` | `{experiment_id, params}` | `{id, dna_hash, status}` | 🔴 |
| GET | `/runs?experiment_id=` | — | `[{id, status, params, metrics, score}]` | 🔴 |
| GET | `/runs/{id}` | — | `{...full run detail}` | 🔴 |
| POST | `/runs/{id}/metrics` | `{name, value, step}` | `{ok}` — *triggers fire here* | 🔴 |
| PATCH | `/runs/{id}/complete` | `{status}` | `{ok}` — *rogue detector fires here* | 🔴 |

### Comparison
| Method | Path | Returns | Status |
|--------|------|---------|--------|
| GET | `/runs/compare?a={id}&b={id}` | See shape below | 🔴 |

```json
{
  "run_a": { "id": 1, "status": "COMPLETED" },
  "run_b": { "id": 2, "status": "COMPLETED" },
  "params":  [ {"key": "learning_rate", "a": 0.01, "b": 0.001, "differs": true} ],
  "metrics": [ {"key": "accuracy", "a": 0.91, "b": 0.87, "differs": true} ]
}
```

### Leaderboard, Alerts, Graveyard, Lineage, Annotations
| Method | Path | Returns | Status |
|--------|------|---------|--------|
| GET | `/leaderboard/{experiment_id}` | `[{rank, run_id, score, metrics}]` | 🔴 |
| GET | `/alerts?unread=true` | `[{id, run_id, type, message, created_at}]` | 🔴 |
| GET | `/graveyard` | `[{run_id, failure_reason, archived_at}]` | 🔴 |
| POST | `/graveyard/{id}/revive` | `{new_run_id, parent_run_id}` | 🔴 |
| GET | `/runs/{id}/lineage` | Nested tree — `{id, children: [...]}` | 🔴 |
| GET/POST | `/runs/{id}/annotations` | `[{id, user_id, comment, created_at}]` | 🔴 |

### NL Search
| Method | Path | Body | Returns | Status |
|--------|------|------|---------|--------|
| POST | `/nl-search` | `{question}` | `{sql, columns, rows}` | 🔴 |

> Always return the generated `sql` — the frontend displays it, and it's the best part of the demo.

---

## 2. Stored procedures & functions (Person A ↔ Person B)

Person B calls these via `supabase.rpc(name, params)`. **Parameter names must match exactly** — this is the most common source of bugs between the two layers.

| Procedure | Parameters | Returns | Status |
|-----------|-----------|---------|--------|
| `calculate_run_score` | `p_run_id int` | `numeric` | 🔴 |
| `revive_run` | `p_run_id int, p_user_id uuid` | `int` (new run id) | 🔴 |
| `recalculate_leaderboard` | `p_experiment_id int` | `void` | 🔴 |
| `get_run_lineage` | `p_run_id int` | `table(...)` recursive CTE | 🔴 |
| `check_parameter_dna` | `p_experiment_id int, p_hash text` | `table(run_id, created_at, result)` | 🔴 |

## 3. Triggers (Person A — Person B must know when these fire)

| Trigger | Table | Fires on | Effect |
|---------|-------|----------|--------|
| `trg_alert_engine` | `metrics` | AFTER INSERT | Checks 3 conditions → inserts into `alerts` |
| `trg_rogue_detector` | `runs` | AFTER UPDATE (status→COMPLETED) | STDDEV check → sets `is_rogue` |
| `trg_dna_check` | `runs` | BEFORE INSERT | Computes/validates `dna_hash` |

> Person B: your API never creates alerts or rogue flags. The database does. Just insert the row.

## 4. Shared enums

```
run_status:     PENDING | RUNNING | COMPLETED | FAILED | ARCHIVED
alert_type:     ACCURACY_REGRESSION | DURATION_ANOMALY | DUPLICATE_CONFIG
user_role:      RESEARCHER | ADMIN
```

## 5. Error response shape (all endpoints)

```json
{ "detail": "Human readable message", "code": "DUPLICATE_DNA" }
```

| Situation | HTTP status |
|-----------|-------------|
| Validation failure | 422 |
| Not authenticated | 401 |
| Accessing another user's data | 403 |
| Not found | 404 |
| Duplicate DNA / conflict | 409 |
