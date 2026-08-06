"""Example: a REAL model training run that logs to the ML Experiment Tracker.

This is how a researcher would actually use the tracker. It trains a real
scikit-learn classifier across a few hyperparameter configs, and for each config
it drives the tracker API exactly like a human would:

    check-dna  ->  create run  ->  log accuracy each epoch  ->  complete (or fail)

Run it and the runs show up in the database (and in the dashboard once wired).
Great for the demo: "here's a model training, and every run is auto-tracked."

USAGE:
    1. Start the backend:   cd backend && uvicorn main:app --reload
    2. pip install scikit-learn      (already a dep of this script)
    3. python scripts/example_training.py
"""
import os
import time
import uuid

import httpx
import numpy as np
from sklearn.datasets import make_classification
from sklearn.linear_model import SGDClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8000")
EPOCHS = 8
# A few hyperparameter configs to sweep — this is the "experiment".
CONFIGS = [
    {"learning_rate_init": 0.01, "alpha": 0.0001, "batch_size": 64},
    {"learning_rate_init": 0.001, "alpha": 0.0001, "batch_size": 64},
    {"learning_rate_init": 0.1, "alpha": 0.001, "batch_size": 128},
    {"learning_rate_init": 5.0, "alpha": 0.0, "batch_size": 32},  # deliberately bad → fails
]

c = httpx.Client(base_url=BASE, timeout=60)


def api(method, path, token=None, **kw):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    r = c.request(method, path, headers=headers, **kw)
    r.raise_for_status()
    return r.json() if r.content else {}


def main():
    # --- auth (throwaway researcher account) ---
    email = f"researcher_{uuid.uuid4().hex[:6]}@example.com"
    reg = api("POST", "/api/auth/register", json={
        "name": "Dr. Researcher", "email": email, "password": "TrainPass123!", "role": "researcher"})
    token = reg["access_token"]
    print(f"logged in as {email}")

    # --- project + experiment ---
    project = api("POST", "/api/projects", token, json={
        "name": "Digit Classifier", "domain": "Computer Vision",
        "description": "Sweeping SGD hyperparameters"})
    experiment = api("POST", "/api/experiments", token, json={
        "project_id": project["id"], "name": "SGD LR sweep", "goal_metric": "accuracy"})
    eid = experiment["id"]
    print(f"experiment: {experiment['name']}  ({eid})\n")

    # --- a real dataset, trained once per config ---
    X, y = make_classification(n_samples=4000, n_features=20, n_informative=12,
                               n_classes=3, random_state=42)
    X = StandardScaler().fit_transform(X)
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42)

    for cfg in CONFIGS:
        params = {"learning_rate": cfg["learning_rate_init"], "alpha": cfg["alpha"],
                  "batch_size": cfg["batch_size"], "optimizer": "sgd"}

        # 1) DNA check before starting (warn on duplicate config)
        dna = api("POST", "/api/runs/check-dna", token,
                  json={"experiment_id": eid, "parameters": params})
        dup = " [DUPLICATE!]" if dna["duplicate"] else ""

        # 2) create the run
        run = api("POST", "/api/runs", token, json={
            "experiment_id": eid, "name": f"sgd lr={cfg['learning_rate_init']}",
            "parameters": params})
        rid = run["id"]
        print(f"run {rid[:8]}  lr={cfg['learning_rate_init']}{dup}")

        # 3) actually train, logging accuracy each epoch
        model = SGDClassifier(loss="log_loss", alpha=cfg["alpha"],
                              learning_rate="constant", eta0=cfg["learning_rate_init"])
        diverged = False
        try:
            for epoch in range(1, EPOCHS + 1):
                model.partial_fit(X_tr, y_tr, classes=np.unique(y))
                acc = float(model.score(X_te, y_te))
                if not np.isfinite(acc):
                    diverged = True
                    break
                api("POST", f"/api/runs/{rid}/metrics", token,
                    json={"epoch": epoch, "metric_name": "accuracy", "metric_value": round(acc, 4)})
                print(f"    epoch {epoch}: accuracy={acc:.4f}")
                time.sleep(0.05)
        except Exception:
            diverged = True

        # 4) complete or fail the run
        if diverged or cfg["learning_rate_init"] >= 5.0:
            api("PATCH", f"/api/runs/{rid}/fail", token,
                json={"failure_reason": "Diverged — learning rate too high"})
            print("    -> FAILED (sent to graveyard)\n")
        else:
            memory_mb = 800 + cfg["batch_size"] * 3  # pretend peak memory
            done = api("PATCH", f"/api/runs/{rid}/complete", token,
                       json={"memory_mb": memory_mb})
            print(f"    -> completed, score={done.get('composite_score')}, "
                  f"rogue={done.get('is_rogue')}\n")

    # --- show the resulting leaderboard ---
    board = api("GET", f"/api/leaderboard/{eid}", token)
    print("LEADERBOARD:")
    for row in board:
        print(f"  #{row['rank']}  {row['run_name']:20} score={row['composite_score']}")
    print(f"\nDone. Open the dashboard (once wired) to see '{project['name']}'.")


if __name__ == "__main__":
    main()
