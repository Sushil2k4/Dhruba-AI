import asyncio
import logging

import httpx

from . import db, incidents, prom
from .config import DEMO

RULES = [
    ("Elevated HTTP errors", "error", "error_threshold"),
    ("High latency", "p95", "latency_threshold"),
    ("Error budget risk", "burn", "burn_threshold"),
]


def reset_changed_rules(before, after):
    for rule, metric, field in RULES:
        if (
            before.evaluation_window != after.evaluation_window
            or getattr(before, field) != getattr(after, field)
            or (metric == "burn" and before.slo != after.slo)
        ):
            incidents.streaks.pop(("demo", rule), None)


async def check_health(client):
    try:
        return (await client.get(DEMO + "/health")).is_success
    except httpx.HTTPError:
        return False


async def observe(client, last):
    s = db.settings()
    ok = await check_health(client)
    try:
        data = await prom.snapshot(client, f"{s.evaluation_window}s", s.slo)
    except httpx.HTTPError:
        data = {"slo": s.slo, "window": f"{s.evaluation_window}s"}
    data["healthy"] = ok
    if (
        not ok
        or (data.get("error") or 0) > 0
        or (data.get("p95") or 0) > s.latency_threshold
    ):
        try:
            data["logs"] = (await client.get(DEMO + "/logs")).raise_for_status().json()
        except httpx.HTTPError:
            data["logs"] = []
    incidents.evaluate(
        "demo",
        "Commerce API",
        "Service unavailable",
        "health failure",
        int(not ok),
        0,
        data,
        True,
    )
    if data.get("scrape") and last == data["scrape"]:
        return last
    if s != db.settings():
        # The settings were edited while we were awaiting network calls.
        return last
    enough = (data.get("total") or 0) >= 10
    for rule, metric, field in RULES:
        incidents.evaluate(
            "demo",
            "Commerce API",
            rule,
            metric,
            data.get(metric) if enough else None,
            getattr(s, field),
            data,
        )
    return data.get("scrape")


async def loop(client):
    last = None
    while True:
        try:
            last = await observe(client, last)
        except Exception:
            logging.exception("Demo evaluation failed")
        await asyncio.sleep(5)
