"""FastAPI application entry point.

Run from the backend/ directory:
    uvicorn main:app --reload

Then open http://localhost:8000/docs to see the whole API surface.

This file does three things: create the app, allow the React dev server to call
it (CORS), and mount every feature router under /api.
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from errors import APIError
from routers import (
    alerts,
    annotations,
    auth,
    experiments,
    graveyard,
    leaderboard,
    nl_search,
    projects,
    runs,
)

app = FastAPI(
    title="ML Experiment Tracker API",
    version="0.1.0",
    description="Backend for the ML Experiment Tracker. See docs/API-CONTRACTS.md.",
)

# Browsers block cross-origin calls by default; the React dev server runs on a
# different port (5173), so we must explicitly allow it or every fetch fails.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(APIError)
async def handle_api_error(request: Request, exc: APIError):
    """Turn any APIError raised in the app into the {detail, code} envelope
    from API-CONTRACTS §5, with the intended HTTP status."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "code": exc.code, **exc.extra},
    )


@app.get("/health", tags=["health"])
def health():
    """Liveness check — no auth, no DB. Confirms the server is up."""
    return {"status": "ok", "service": "ml-tracker-api"}


# Mount routers. The prefix is prepended to every path inside the router, and
# `tags` groups them into sections on the /docs page.
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(experiments.router, prefix="/api/experiments", tags=["experiments"])
app.include_router(runs.router, prefix="/api/runs", tags=["runs"])
app.include_router(leaderboard.router, prefix="/api/leaderboard", tags=["leaderboard"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["alerts"])
app.include_router(graveyard.router, prefix="/api/graveyard", tags=["graveyard"])
app.include_router(nl_search.router, prefix="/api/nl-search", tags=["nl-search"])
# annotations uses /api because its paths span /runs/... and /annotations/...
app.include_router(annotations.router, prefix="/api", tags=["annotations"])
