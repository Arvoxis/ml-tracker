"""End-to-end smoke test for the ML Experiment Tracker backend.

Drives every REST endpoint against a running backend + the real Supabase DB,
exercising the full flow and all the database triggers/procedures. Use it to
verify the backend works after any change, and as a live demo of the API.

USAGE:
    1. Start the backend:   cd backend && uvicorn main:app --reload
    2. Run this:            python scripts/smoke_test.py
       (optionally set BASE_URL, default http://127.0.0.1:8000)

Note: it creates a throwaway test user + demo data in Supabase each run.
"""
import os
import uuid

import httpx

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8000")
c = httpx.Client(base_url=BASE, timeout=120)
passed, failed = 0, 0


def check(label, resp, ok=(200, 201, 204)):
    global passed, failed
    good = resp.status_code in ok
    passed, failed = passed + good, failed + (not good)
    body = resp.text if len(resp.text) < 160 else resp.text[:160] + "…"
    print(f"  [{'PASS' if good else 'FAIL'}] {label:22} {resp.status_code}  {body}")
    return resp


def section(title):
    print(f"\n── {title} " + "─" * (40 - len(title)))


# ─────────────────────────────────────────────────────────────────────────────
section("AUTH")
email = f"smoke_{uuid.uuid4().hex[:8]}@example.com"
reg = check("register", c.post("/api/auth/register", json={
    "name": "Smoke Test", "email": email, "password": "TestPass123!", "role": "researcher"}))
token = reg.json().get("access_token")
if not token:
    token = c.post("/api/auth/login", json={"email": email, "password": "TestPass123!"}).json().get("access_token")
h = {"Authorization": f"Bearer {token}"}
check("me", c.get("/api/auth/me", headers=h))
check("no-token → 401", c.get("/api/projects"), ok=(401, 403))

section("PROJECTS / EXPERIMENTS")
pid = check("create project", c.post("/api/projects", headers=h, json={"name": "Spam Classifier", "domain": "NLP"})).json()["id"]
check("list projects", c.get("/api/projects", headers=h))
eid = check("create experiment", c.post("/api/experiments", headers=h, json={"project_id": pid, "name": "lr sweep"})).json()["id"]
check("get weights", c.get(f"/api/experiments/{eid}/weights", headers=h))

section("RUNS  (create → metrics → complete; triggers fire)")
check("check-dna (fresh)", c.post("/api/runs/check-dna", headers=h, json={"experiment_id": eid, "parameters": {"lr": 0.01, "batch": 32}}))
run_ids = []
for i, accs in enumerate([[0.6, 0.75, 0.91], [0.5, 0.55, 0.58]]):
    rid = check(f"create run {i}", c.post("/api/runs", headers=h, json={
        "experiment_id": eid, "name": f"run {i}", "parameters": {"lr": 0.01 * (i + 1), "batch": 32}})).json()["id"]
    run_ids.append(rid)
    for epoch, acc in enumerate(accs, 1):
        c.post(f"/api/runs/{rid}/metrics", headers=h, json={"epoch": epoch, "metric_name": "accuracy", "metric_value": acc})
    check(f"complete run {i}", c.patch(f"/api/runs/{rid}/complete", headers=h, json={"memory_mb": 1200 + i * 500}))
check("check-dna (dup)", c.post("/api/runs/check-dna", headers=h, json={"experiment_id": eid, "parameters": {"lr": 0.01, "batch": 32}}))

section("READS  (list / detail / leaderboard / compare / alerts)")
check("list runs", c.get(f"/api/runs?experiment_id={eid}", headers=h))
check("run detail", c.get(f"/api/runs/{run_ids[0]}", headers=h))
check("leaderboard", c.get(f"/api/leaderboard/{eid}", headers=h))
check("compare", c.get(f"/api/runs/compare?a={run_ids[0]}&b={run_ids[1]}", headers=h))
check("alerts", c.get("/api/alerts", headers=h))

section("ANNOTATIONS")
check("add annotation", c.post(f"/api/runs/{run_ids[0]}/annotations", headers=h, json={"comment": "best so far"}))
check("list annotations", c.get(f"/api/runs/{run_ids[0]}/annotations", headers=h))

section("WEIGHTS → RESCORE")
check("set weights", c.put(f"/api/experiments/{eid}/weights", headers=h, json={"accuracy_weight": 0.8, "speed_weight": 0.1, "memory_weight": 0.1}))

section("GRAVEYARD → REVIVE → LINEAGE (recursive CTE)")
doomed = c.post("/api/runs", headers=h, json={"experiment_id": eid, "name": "doomed", "parameters": {"lr": 5.0}}).json()["id"]
check("fail run", c.patch(f"/api/runs/{doomed}/fail", headers=h, json={"failure_reason": "diverged to NaN"}))
check("graveyard", c.get(f"/api/graveyard?experiment_id={eid}", headers=h))
new_run = check("revive", c.post(f"/api/graveyard/{doomed}/revive", headers=h)).json().get("new_run_id")
check("lineage (family tree)", c.get(f"/api/runs/{new_run}/lineage", headers=h))

section("NL SEARCH  (needs Ollama + read-only pooler connection)")
check("nl-search", c.post("/api/nl-search", headers=h, json={"question": "list all completed runs"}),
      ok=(200, 400, 503))  # 503/400 acceptable until Ollama+pooler are wired

print(f"\n{'=' * 52}\nRESULT: {passed} passed, {failed} failed")
