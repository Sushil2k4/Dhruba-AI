import asyncio
import json
import os
import random
import time
from collections import deque
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    Counter,
    Gauge,
    Histogram,
    generate_latest,
)
from pydantic import BaseModel, ConfigDict, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

app = FastAPI(title="Commerce API")
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=["demo", "localhost", "127.0.0.1", "testserver"],
)
requests = Counter("shop_requests", "Commerce responses", ["route", "status"])
duration = Histogram(
    "shop_duration_seconds",
    "End to end commerce duration",
    buckets=(
        0.025,
        0.05,
        0.075,
        0.1,
        0.125,
        0.15,
        0.2,
        0.25,
        0.4,
        0.5,
        0.65,
        0.8,
        1,
        1.25,
        1.5,
        2,
        2.5,
        3,
        5,
    ),
)
healthy = Gauge("shop_healthy", "Current application health")
healthy.set(1)
routes = {"/api/products", "/api/orders"}
for route in routes:
    for status in ("200", "500", "503"):
        requests.labels(route, status)
logs = deque(maxlen=160)
orders = deque(maxlen=100)
products = [{"id": 1, "name": "Field notebook"}, {"id": 2, "name": "Compass"}]


class Fault(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["normal", "errors", "latency", "outage"]
    percent: Literal[10, 25, 50] = 25
    delay: Literal[500, 1000, 2000] = 1000


fault = Fault(mode="normal")


@app.middleware("http")
async def observe(request: Request, call_next):
    route = request.url.path.rstrip("/")
    if route not in routes:
        return await call_next(request)
    started = time.perf_counter()
    current = fault
    error = None
    await asyncio.sleep(random.uniform(0.024, 0.115))
    if current.mode == "latency":
        await asyncio.sleep(current.delay / 1000)
    if current.mode == "outage":
        error = "Simulated service degradation"
        response = JSONResponse({"detail": error}, 503)
    elif current.mode == "errors" and random.random() < current.percent / 100:
        error = "Simulated database connection failure"
        response = JSONResponse({"detail": error}, 500)
    else:
        try:
            response = await call_next(request)
        except Exception:
            error = "Unhandled request failure"
            response = JSONResponse({"detail": error}, 500)
    elapsed = time.perf_counter() - started
    status = response.status_code
    duration.observe(elapsed)
    requests.labels(route, str(status)).inc()
    entry = dict(
        timestamp=time.time(),
        severity="ERROR" if status >= 500 else "INFO",
        route=route,
        status=status,
        duration_ms=round(elapsed * 1000, 2),
        error=error,
    )
    logs.append(entry)
    print(json.dumps(entry))
    return response


@app.get("/metrics")
async def metrics():
    return Response(generate_latest(), headers={"Content-Type": CONTENT_TYPE_LATEST})


@app.get("/ready")
async def ready():
    return {"ready": True}


@app.get("/health")
async def health():
    ok = fault.mode != "outage"
    return JSONResponse({"healthy": ok}, 200 if ok else 503)


@app.get("/api/products")
async def list_products():
    return products


@app.get("/api/orders")
async def list_orders():
    return list(orders)


class Order(BaseModel):
    product_id: int = Field(ge=1, le=2, strict=True)


@app.post("/api/orders")
async def create(order: Order):
    orders.append(order)
    return order


@app.get("/logs")
async def recent():
    sample = [x for x in logs if x["timestamp"] >= time.time() - 25]
    return [x for x in sample[:-3] if x["error"] or x["duration_ms"] > 400][
        -5:
    ] + sample[-3:]


@app.get("/fault")
async def status():
    return fault


@app.post("/fault")
async def inject(body: Fault, request: Request):
    global fault
    if os.getenv("LOCAL_DEMO") != "true" or request.headers.get("origin"):
        raise HTTPException(403, "Local backend control only")
    changed = fault.mode != body.mode or (body.mode != "normal" and body != fault)
    fault = body
    healthy.set(int(body.mode != "outage"))
    return {**fault.model_dump(), "changed": changed}
