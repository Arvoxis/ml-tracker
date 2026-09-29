# Running the full stack with Docker

One command brings up the **backend**, **frontend**, and a local **Ollama** LLM.
Supabase is hosted, so it isn't containerised — the backend reaches it via
`backend/.env`.

## Prerequisites (one-time)
1. **Docker Desktop** installed and running.
2. **`backend/.env`** filled in — Supabase keys (see `backend/.env.example`).
   `DATABASE_URL_READONLY` is listed there but is **not currently read by any backend
   code**; NL Search executes through the `nl_exec_readonly` database function instead
   (`db/nl_readonly_exec.sql`). Leaving it blank is fine.
3. A **root `.env`** with the frontend's public Supabase config:
   ```
   VITE_SUPABASE_URL=<same value as SUPABASE_URL>
   VITE_SUPABASE_ANON_KEY=<same value as SUPABASE_ANON_KEY>
   ```
   Both files are gitignored — never commit them.

## Start everything
```bash
docker compose up --build
```
- Frontend → http://localhost:5173
- Backend  → http://localhost:8000/docs
- Ollama   → http://localhost:11434

The first run installs frontend deps and builds the backend image (a few
minutes). Later runs are fast — `node_modules` and Ollama models are cached in
named volumes.

## First run only: pull the LLM models
The Ollama container starts empty. Pull the models once — they persist in the
`ollama_models` volume afterwards:
```bash
docker compose exec ollama ollama pull llama3
docker compose exec ollama ollama pull nomic-embed-text
```

## Stop
```bash
docker compose down          # stop containers, keep volumes (models/deps)
docker compose down -v       # also remove the cached model + node_modules volumes
```

## Notes
- The backend calls Ollama at `http://ollama:11434` (compose network), overridden
  from the `.env` default automatically.
- The frontend's browser code calls the backend at `http://localhost:8000`
  (published port), so CORS must allow `http://localhost:5173` — it does.
