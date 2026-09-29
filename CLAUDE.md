# ML Experiment Tracker

DBMS course project, 3 people. A "lite MLflow" for tracking ML training runs.

**The database is the hero.** Logic that would normally live in application code deliberately
lives in Postgres — triggers, stored procedures, materialised views, recursive CTEs. That is
the *point of the project*. Do not "simplify" a trigger or a stored procedure by moving its
logic into Python. That would defeat the grading criteria.

Repo: `github.com/Arvoxis/ml-tracker`

## Two documents outrank the code

1. **`docs/API-CONTRACTS.md`** — the shared source of truth between all three layers.
   A silent contract change is the fastest way to break a 3-person project. If a change
   touches an endpoint shape, a procedure signature or a trigger, update this file and
   say so explicitly in the response.
2. **`GIT_RULES.md`** — ownership split. Person A owns `/db`, B owns `/backend`,
   C owns `/frontend`. **Don't edit another person's folder**; raise it instead.

## Layout

```
db/        schema.sql · procedures.sql · triggers.sql · views.sql
           indexes.sql · rls.sql · seed.sql · nl_*.sql       (Person A)
backend/   FastAPI. routers/ → services/ → db. schemas/ = pydantic  (Person B)
frontend/  React + Vite                                             (Person C)
docker-compose.yml · docs/API-CONTRACTS.md                     (shared, via PR)
```

Backend layering is strict: `routers/` handle HTTP only, `services/` hold logic and call
Postgres, `schemas/` are pydantic models. A router should not contain SQL.

Feature pairs line up across `routers/`, `services/` and `schemas/`: experiments, runs,
projects, alerts, annotations, graveyard, leaderboard, nl_search, auth.

## Conventions locked by the contract

- Base URL `http://localhost:8000/api`
- Every route except `/auth/*` and `/health` needs `Authorization: Bearer <supabase-jwt>`
- **All IDs are UUID strings in JSON, never integers.**
- `nl_search` runs generated SQL through `db/nl_readonly_exec.sql` — **read-only by
  construction.** Never widen that path to allow writes.

## Conda env

**`back`** — this is the env `psycopg` and `supabase` are installed in, alongside
fastapi/uvicorn. No torch here and none needed.

```
C:\Users\Raksh\anaconda3\envs\back\python.exe -m uvicorn backend.main:app --reload
```

## Rules

- **Never commit `.env`** — it holds the Supabase keys. `.env.example` stays current.
- Never commit to `main`; branch, then PR. Pull `main` before starting work.
- Schema changes are migrations against `db/schema.sql`, coordinated with Person A.
- `TESTING.md` and `DOCKER.md` are current — read them before inventing a new workflow.
