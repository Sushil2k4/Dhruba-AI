import asyncio
import math
import time

import httpx

from .config import PROM
from .reliability import calculate


def number(value):
    try:
        n = float(value)
    except (ValueError, TypeError, OverflowError) as exc:
        raise httpx.RequestError("Invalid Prometheus sample") from exc
    return n if math.isfinite(n) else None


async def query(client, expr, **params):
    endpoint = "query_range" if "start" in params else "query"
    r = await client.get(PROM + "/api/v1/" + endpoint, params={"query": expr, **params})
    r.raise_for_status()
    try:
        result = r.json()["data"]["result"]
        if not isinstance(result, list) or len(result) > 1:
            raise ValueError("Expected an aggregated result")
        if result:
            samples = result[0]["values"] if "start" in params else [result[0]["value"]]
            if not isinstance(samples, list) or any(
                not isinstance(pair, list)
                or len(pair) != 2
                or not isinstance(pair[0], (int, float))
                or not math.isfinite(pair[0])
                for pair in samples
            ):
                raise ValueError("Invalid sample shape")
        return result
    except (KeyError, ValueError, TypeError) as exc:
        raise httpx.RequestError("Malformed Prometheus result") from exc


async def snapshot(client, window, slo):
    now = time.time()
    total = f"sum(increase(shop_requests_total[{window}]))"
    failed = f'sum(increase(shop_requests_total{{status=~"5.."}}[{window}]))'
    expressions = {
        "total": total,
        "failed": failed,
        "rps": f"sum(rate(shop_requests_total[{window}]))",
        "mean": f"1000*sum(rate(shop_duration_seconds_sum[{window}]))/sum(rate(shop_duration_seconds_count[{window}]))",
        "p95": f"1000*histogram_quantile(0.95,sum by(le)(rate(shop_duration_seconds_bucket[{window}])))",
        "scrape": 'timestamp(up{job="demo"})',
        "up": 'up{job="demo"}',
    }

    async def read(expr):
        data = await query(client, expr, time=now)
        return number(data[0]["value"][1]) if data else None

    values = await asyncio.gather(*map(read, expressions.values()))
    data = dict(zip(expressions, values))
    if not data["scrape"] or not -1 <= now - data["scrape"] <= 15 or data["up"] != 1:
        raise httpx.RequestError("Missing or stale scrape")
    return {
        **data,
        "evaluated": now,
        **calculate(data["total"], data["failed"], slo),
        "window": window,
        "slo": slo,
    }


async def history(client, window):
    span = {"5m": 300, "15m": 900, "1h": 3600}[window]
    step = max(5, span // 150)
    end = int(time.time()) // step * step
    period = max(20, step * 2)
    expr = (
        '100 * sum(rate(shop_requests_total{status!~"5.."}[PERIODs])) / sum(rate(shop_requests_total[PERIODs]))'
        ' and on() (up{job="demo"} == 1) and on() (time()-timestamp(up{job="demo"}) <= 15)'
    ).replace("PERIOD", str(period))
    data = await query(client, expr, start=end - span, end=end, step=step)
    points = {int(t): number(v) for t, v in data[0]["values"]} if data else {}
    return {
        "period": period,
        "points": [
            {"time": t, "success": points.get(t)}
            for t in range(end - span, end + 1, step)
        ],
    }
