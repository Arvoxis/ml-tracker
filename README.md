<div align="center">

# ML Experiment Tracker

**A database-native system for tracking, scoring, and querying machine learning experiments — where the core logic lives inside PostgreSQL, not the application.**

[![Patent](https://img.shields.io/badge/Patent-Published%20(IPO)-1f3a5f?style=for-the-badge)](#patent)
[![License](https://img.shields.io/badge/License-MIT-3fae4b?style=for-the-badge)](LICENSE)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](#)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-20232a?style=for-the-badge&logo=react&logoColor=61dafb)](#)
[![Ollama](https://img.shields.io/badge/Ollama-local%20LLM-000000?style=for-the-badge)](#)

</div>

---

## <a name="patent"></a>📄 Patent

The architecture behind this project is a **published patent** with the Indian Patent Office.

> **Database-Native Machine Learning Experiment Tracking System with Trigger-Based Deduplication and Recursive Lineage**
> Application No. **202641123056** · Indian Patent Office Journal **43/2026**

---

## What it is

A lightweight "MLflow", but built on one deliberate bet: **the database is the engine.**

Logic that normally lives in application code — deduplication, lineage, anomaly detection, scoring — runs **inside PostgreSQL** as triggers, stored procedures, recursive CTEs and materialized views. The API is a thin layer that delegates to the database rather than reimplementing it. On top sits a natural-language search that turns plain English into safe, read-only SQL using a local LLM.

## Core features

| Feature | What it does | Database concept |
|---|---|---|
| **Trigger-based deduplication** | Hashes each run's parameters into a SHA-256 "DNA" fingerprint and flags duplicate configs on insert | `BEFORE INSERT` trigger, hashing |
| **Recursive lineage** | Reconstructs the full parent–child ancestry of any run, including revived failed runs | Recursive CTE, self-referencing FK |
| **Rogue-run detection** | Auto-flags runs that are 3+ standard deviations from the experiment mean | Window functions, `STDDEV` |
| **Smart alert engine** | Detects accuracy regressions and duration anomalies as metrics are logged | Triggers, aggregations |
| **Weighted leaderboard** | Live composite scoring with user-defined metric weights | Stored procedures, materialized view, `RANK()` |
| **Natural-language search** | Plain English → SQL via a local LLM; read-only by construction, with a vector cache for instant repeats | `pgvector(768)`, HNSW index |
| **Experiment graveyard** | Failed runs are archived (never deleted) and can be revived with lineage intact | Auto-archive trigger |
| **Run comparison & annotations** | Side-by-side diff of any two runs; team comments on runs | Joins, JSONB, foreign keys |

## How natural-language search stays safe

1. The question is embedded and checked against a `pgvector` cache of past questions (HNSW nearest-neighbour). A close match reuses the previous SQL and skips the LLM entirely — a repeat query drops from ~20 s to ~2 s.
2. On a miss, a local Ollama model writes a single `SELECT`.
3. An application-side filter rejects anything that is not a read-only `SELECT`.
4. The query runs through a `SECURITY DEFINER` function inside a **forced read-only transaction** — so even a bypassed filter physically cannot write.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite |
| Backend | Python FastAPI (routers → services → db) |
| Database | PostgreSQL (Supabase) |
| Local LLM | Ollama — `gemma3:4b` (text-to-SQL) + `nomic-embed-text` (embeddings) |
| Vector search | pgvector + HNSW |
| Auth | Supabase Auth (JWT) |

## Getting started

### Prerequisites
- Python 3.11 and Node 20+
- A [Supabase](https://supabase.com) project (free tier) with the SQL in [`db/`](db/) applied via the SQL editor
- [Ollama](https://ollama.com) with the two models pulled:
  ```bash
  ollama pull gemma3:4b
  ollama pull nomic-embed-text
  ```

### Setup
```bash
git clone https://github.com/Arvoxis/ml-tracker.git
cd ml-tracker

# Environment: two files, both required
cp backend/.env.example backend/.env       # Supabase keys (server-side)
cp frontend/.env.example frontend/.env     # Supabase URL + anon key (browser)
# then fill in the values from Supabase > Project Settings > API
```

### Run
```bash
# Backend (from backend/)
cd backend && uvicorn main:app --reload      # http://localhost:8000/docs

# Frontend (from frontend/, in a second terminal)
cd frontend && npm install && npm run dev     # http://localhost:5173
```

Or run the whole stack with Docker — see [DOCKER.md](DOCKER.md).

> NL search needs Ollama running locally. The database triggers, procedures and views run in Postgres regardless.

## Project structure

```
ml-tracker/
├── backend/     # FastAPI — routers, services, schemas, Supabase client
├── frontend/    # React + Vite — dashboard, leaderboard, comparison, NL search
├── db/          # All SQL — schema, triggers, procedures, views, indexes, seed
├── docs/        # API contracts and architecture notes
├── scripts/     # Smoke test + example training run
└── docker-compose.yml
```

## Database concepts demonstrated

Triggers · Stored Procedures · Materialized Views · Recursive CTEs · Window Functions · Transactions · B-tree / GIN / HNSW Indexing · JSONB · pgvector · Row-Level Security · Foreign Keys & Referential Integrity · Aggregations

## Team

| Contributor | Area |
|---|---|
| **Rakshit Sinha** | Backend & natural-language search (FastAPI, read-only SQL execution, vector cache) |
| **Suyash** | Database — schema, triggers, stored procedures, views, RLS, seed data |
| **Yashashwi Jain** | Frontend — the React "Mission Control" dashboard |

Guided by **Dr. Sangeetha S**.

## License

[MIT](LICENSE) — a 3rd-year B.Tech DBMS course project, open for reference.
