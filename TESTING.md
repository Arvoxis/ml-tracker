# Testing the ML Experiment Tracker

Three ways to test, from "backend only" to "full stack".

## Prerequisites
- Backend env ready: `conda activate back` and `pip install -r backend/requirements.txt`
- `backend/.env` filled in (Supabase keys — see `backend/.env.example`)
- For the scripts: `pip install -r scripts/requirements.txt`

Start the backend in one terminal (leave it running):
```bash
conda activate back
cd backend
uvicorn main:app --reload
```
API docs: http://localhost:8000/docs

---

## 1. Backend smoke test (verifies EVERYTHING in one command)
Drives every endpoint against the live database — auth, projects, experiments,
runs, metrics, scoring, leaderboard, comparison, alerts, annotations, graveyard,
revive, lineage, NL search. Prints PASS/FAIL per feature.
```bash
python scripts/smoke_test.py
```
Expected: **26 passed** (NL search shows 503 until Ollama + the read-only pooler
connection are configured — see below).

## 2. Example: real model training → tracker
Trains real scikit-learn models across a hyperparameter sweep and logs every run
to the API — exactly how a researcher would use the tool. Creates a "Digit
Classifier" project you can then view in the dashboard.
```bash
python scripts/example_training.py
```

## 3. Frontend
```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```
> Pages currently render **mock data** until they're wired to the backend.

## 4. Full stack in one command (Docker)
See `DOCKER.md`. Brings up backend + frontend + Ollama together.
```bash
docker compose up --build
```

---

## NL Search — extra setup
NL Search needs two things beyond the above:
1. **Ollama** running locally with a model: `ollama pull gemma3:4b` and
   `ollama pull nomic-embed-text`. On a machine whose GPU errors, set
   `OLLAMA_NUM_GPU=0` in `backend/.env` to force CPU.
2. **A read-only Postgres pooler connection** in `backend/.env` as
   `DATABASE_URL_READONLY` (the `aws-0-<region>.pooler.supabase.com` host — the
   direct `db.<project>.supabase.co` host is IPv6-only and won't resolve on most
   networks).

Once both are set, `scripts/smoke_test.py` reaches **27/27**.
