"""
main.py — MAT AI Gateway FastAPI application entry point.

Architecture reference: modules/mat/02-architecture/system-architecture.md §3.3
Deployment reference:   modules/mat/02-architecture/deployment-architecture.md §3.3
"""

from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# ---------------------------------------------------------------------------
# Startup validation — raise immediately if required env vars are absent.
# This must happen at module import time so container health probes catch
# mis-configuration before any request is served.
# ---------------------------------------------------------------------------
_REQUIRED_ENV_VARS = (
    "OPENAI_API_KEY",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
)

for _var in _REQUIRED_ENV_VARS:
    if not os.environ.get(_var):
        raise RuntimeError(
            f"Required environment variable '{_var}' is not set. "
            f"Please configure {_var} before starting the MAT AI Gateway."
        )

# ---------------------------------------------------------------------------
# Application factory
# ---------------------------------------------------------------------------
app = FastAPI(
    title="MAT AI Gateway",
    version="1.0.0",
    description="MAT AI Gateway — Python FastAPI microservice for AI-powered compliance operations.",
)

# CORS — allow all origins in dev; configurable via CORS_ORIGINS env var in production.
# When CORS_ORIGINS is unset or "*", credentials are disabled (browser security requirement
# for wildcard origins). When explicit origins are provided, credentials are allowed.
_raw_cors_origins = os.environ.get("CORS_ORIGINS")
if not _raw_cors_origins or _raw_cors_origins.strip() == "*":
    _cors_origins: list[str] = ["*"]
    _cors_allow_credentials = False
else:
    _cors_origins = [
        origin.strip()
        for origin in _raw_cors_origins.split(",")
        if origin.strip()
    ]
    _cors_allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_cors_allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
from routers.ai_routes import router as ai_router  # noqa: E402
from routers.kuc_routes import router as kuc_router  # noqa: E402

app.include_router(ai_router)
app.include_router(kuc_router)
from routers.course_creator_routes import router as course_creator_router  # noqa: E402
app.include_router(course_creator_router)

if os.environ.get("RENDER_SERVICE_ID") == "srv-d6ijosea2pns7396gkg0":
    from routers.course_creator_incidents import router as course_creator_incident_router

    app.include_router(course_creator_incident_router)


# ---------------------------------------------------------------------------
# Health endpoint — no authentication required
# ---------------------------------------------------------------------------
@app.get("/health")
def health() -> dict:
    """Liveness probe — returns {"status": "ok"}."""
    return {"status": "ok"}
