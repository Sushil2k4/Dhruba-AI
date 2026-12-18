import asyncio
import time
from contextlib import asynccontextmanager
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse
from pydantic import BaseModel, ConfigDict
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import ai, db, incidents, monitor, prom, sites
from .config import DEMO, LOCAL, RecordId, Settings, Window


@asynccontextmanager
async def lifespan(app):
    db.init()
    async with httpx.AsyncClient(timeout=3, trust_env=False) as client:
        app.state.client = client
        tasks = [
            asyncio.create_task(monitor.loop(client)),
            asyncio.create_task(sites.loop()),
        ]
        try:
            yield
        finally:
            for task in tasks:
                task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)


app = FastAPI(title="Dhruba AI", lifespan=lifespan)
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=["localhost", "127.0.0.1", "backend", "testserver"],
)
app.include_router(sites.router)


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, exc: RequestValidationError):
    # Never reflect submitted URLs, secrets or non-JSON numbers in error responses.
    errors = exc.errors()
    field = ".".join(str(part) for part in errors[0]["loc"][:2])
    return JSONResponse(
        {"detail": f"Invalid {field}. Check the submitted values."}, 422
    )


@app.middleware("http")
async def local_writes(request: Request, call_next):
    if request.method not in ("GET", "HEAD") and request.headers.get("origin") not in {
        None,
        *[
            f"http://{host}:{port}"
            for host in ("localhost", "127.0.0.1")
            for port in (5173, 8000)
        ],
    }:
        return JSONResponse({"detail": "Use the local console"}, 403)
    return await call_next(request)


@app.get("/api/health")
async def health():
    return {"ready": True}


@app.get("/api/settings")
async def settings() -> Settings:
    return db.settings()


@app.patch("/api/settings")
async def patch(body: Settings) -> Settings:
    before = db.settings()
    s = before.model_copy(update=body.model_dump(exclude_unset=True))
    with db.db() as con:
        con.execute("UPDATE settings SET config=?", (s.model_dump_json(),))
    if s != before:
        monitor.reset_changed_rules(before, s)
    return s


@app.get("/api/reliability")
@app.get("/api/metrics/overview")
async def overview(window: Window = "5m"):
    client = app.state.client
    s = db.settings()
    try:
        data = await prom.snapshot(client, window, s.slo)
    except httpx.HTTPError:
        raise HTTPException(
            503, "Prometheus or demo scrape unavailable. Waiting for fresh samples."
        )
    return {
        **data,
        "healthy": await monitor.check_health(client),
        "mttr": db.mttr(),
        "refreshed": time.time(),
    }


@app.get("/api/metrics/history")
async def history(window: Window = "5m"):
    try:
        return await prom.history(app.state.client, window)
    except httpx.HTTPError:
        raise HTTPException(503, "Prometheus history unavailable")


@app.get("/api/incidents")
async def index():
    return incidents.list_incidents()


@app.get("/api/incidents/{id}")
async def detail(id: RecordId):
    row = incidents.get(id)
    if not row:
        raise HTTPException(404, "Unknown incident")
    return row


@app.post("/api/incidents/{id}/analyze")
async def analyze(id: RecordId) -> ai.Analysis:
    return await ai.analyze(id)


@app.post("/api/incidents/{id}/postmortem", response_class=PlainTextResponse)
async def report(id: RecordId):
    return await ai.report(id)


class Scenario(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["errors", "latency", "outage"]
    percent: Literal[10, 25, 50] = 25
    delay: Literal[500, 1000, 2000] = 1000


async def fault(body=None):
    if body and not LOCAL:
        raise HTTPException(403, "Lab disabled in this environment")
    try:
        client = app.state.client
        r = (
            await client.post(DEMO + "/fault", json=body)
            if body
            else await client.get(DEMO + "/fault")
        )
        return {**r.raise_for_status().json(), "enabled": LOCAL}
    except httpx.HTTPError:
        raise HTTPException(503, "Demo controls unavailable")


@app.get("/api/lab/status")
async def status():
    s = db.settings()
    try:
        impact = await prom.snapshot(app.state.client, f"{s.evaluation_window}s", s.slo)
    except httpx.HTTPError:
        impact = None
    return {
        **await fault(),
        "impact": impact,
        "healthy": await monitor.check_health(app.state.client),
    }


@app.post("/api/lab/start")
async def start(body: Scenario):
    return await fault(body.model_dump())


@app.post("/api/lab/restore")
async def restore():
    result = await fault({"mode": "normal"})
    if not result.get("changed"):
        return result
    with db.db() as con:
        for row in con.execute(
            "SELECT id FROM incidents WHERE service='demo' AND resolved_at IS NULL"
        ):
            incidents.record(
                con,
                row[0],
                "RESTORE",
                "Disabled demo faults. Verification pending.",
                time.time(),
            )
    return result
