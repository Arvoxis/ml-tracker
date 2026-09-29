# ML Experiment Tracker

> A database-heavy full-stack system for logging, tracking, comparing, and querying machine learning experiments — powered by PostgreSQL at its core, with a natural language interface on top.

**DBMS Course Project** · 3rd Year B.Tech CSE

---

## What it is

A "lite MLflow" for tracking ML training runs — but with features the real tools don't have at the database layer: natural language search, a graveyard system for failed runs, Postgres-powered smart alerts, run comparison, and full experiment lineage tracking.

**The database is the hero.** Logic that would normally live in application code deliberately lives in Postgres instead — triggers, stored procedures, materialised views, and recursive CTEs do the heavy lifting.

## Core features

| # | Feature | Database concept |
|---|---------|------------------|
| 1 | **Experiment Graveyard & Revival** — failed runs are archived, never deleted, and can be revived with full lineage | Recursive CTEs, self-referencing FK |
| 2 | **Smart Alert Engine** — auto-detects accuracy regression, duration anomalies, duplicate configs | Triggers, aggregations |
| 3 | **Weighted Leaderboard** — user-defined metric weights, live composite scoring | Stored procedures, materialised views |
| 4 | **Parameter DNA** — hash fingerprint of every config, warns before duplicate runs | Hashing, unique indexes |
| 5 | **Run Comparison** — instant side-by-side diff of any two runs | Joins, JSONB operations |
| 6 | **Team Annotations** — comments on runs | Foreign keys |
| 7 | **Natural Language Search** — plain English → SQL via local LLM, read-only enforced | pgvector, HNSW index |
| 8 | **Rogue Run Detector** — auto-flags runs 3+ standard deviations from the mean | Window functions, STDDEV |

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React |
| Backend | Python FastAPI |
| Database | PostgreSQL via Supabase |
| LLM | Ollama (local, no API key needed) |
| Vector search | pgvector + HNSW |
| Auth | Supabase Auth (JWT) |
| Containerisation | Docker + Docker Compose |

## Project structure

```
ml-tracker/
├── backend/          # Python FastAPI — routers, services, Supabase client
├── frontend/         # React — dashboard, leaderboard, comparison, NL search
├── db/               # All SQL — schema, triggers, procedures, views, seed data
├── docs/             # API contracts, DB contracts, architecture notes
├── docker-compose.yml
├── .env.example
└── GIT_RULES.md      # Read this before your first commit
```

## Getting started

```bash
# 1. Clone (do NOT clone into a OneDrive/Dropbox synced folder)
git clone <repo-url>
cd ml-tracker

# 2. Set up environment variables — there are TWO, both are required
#    backend/.env : Supabase keys (used by the backend container)
#    .env  (root) : VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY for the frontend
copy backend\.env.example backend\.env   &&  copy .env.example .env    # Windows
cp backend/.env.example backend/.env     &&  cp .env.example .env      # Mac/Linux
# then fill in the Supabase values in both

# 3. Start everything
docker compose up
```

> Copying only the root `.env` is not enough — `docker-compose.yml` loads the backend's
> environment from `backend/.env`, so the API container will start without its Supabase keys.
> See [DOCKER.md](DOCKER.md).

Frontend: http://localhost:5173 · Backend API docs: http://localhost:8000/docs

## Team

| Person | Role | Owns |
|--------|------|------|
| A | Database Architect | `/db` — schema, triggers, procedures, views, RLS, indexes |
| B | Backend Engineer | `/backend` — REST API, auth, services |
| C | Frontend Engineer | `/frontend` — all React pages and components |

Shared files (`docker-compose.yml`, `README.md`, `.env.example`) belong to nobody — anyone
may change them, always via a PR. See [GIT_RULES.md](GIT_RULES.md).

## Contributing

**Read [GIT_RULES.md](GIT_RULES.md) before making your first commit.**

The short version:
1. Never commit directly to `main` — always branch
2. Always `git pull origin main` before starting new work
3. Never commit `.env`

## Database concepts demonstrated

Triggers · Stored Procedures · Materialised Views · Transactions · Recursive CTEs · Window Functions · B-tree / GIN / HNSW Indexing · JSONB · pgvector · Foreign Keys & Referential Integrity · Aggregations · Row-Level Security · Real-time Subscriptions
