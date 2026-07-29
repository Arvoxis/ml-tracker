"""Routers — one module per feature area. Each exposes `router` (an APIRouter),
which main.py mounts under a URL prefix. Endpoints are stubs for now: they
return {"todo": ...} so the full API surface is visible at /docs and Person C
can build against it before the real logic lands.
"""
