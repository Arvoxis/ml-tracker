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
1. **Ollama** running locally with a model: `ollama pull llama3` and
   `ollama pull nomic-embed-text`. This must match `OLLAMA_MODEL` in `backend/.env`,
   whose default is `llama3` (`backend/config.py`). On a machine whose GPU errors, set
   `OLLAMA_NUM_GPU=0` in `backend/.env` to force CPU.
2. **The `nl_exec_readonly` function installed** — run `db/nl_readonly_exec.sql` against
   the database. Generated SQL is executed through that `SECURITY DEFINER` function over
   Supabase's HTTPS API (`backend/services/nl_search_service.py::_execute_readonly`), which
   is what makes the path read-only by construction. If it is missing, NL Search returns
   "Read-only query function is not installed".

   > `DATABASE_URL_READONLY` appears in `backend/.env.example` and `docker-compose.yml`, but
   > no backend code reads it — the RPC above replaced the direct pooler connection. Same for
   > the `psycopg` entry in `backend/requirements.txt`. Neither is needed to reach 27/27.

Once both are set, `scripts/smoke_test.py` reaches **27/27**.
