"""Opt-in exercise against a running local stack. Leaves genuine incident history."""

import math
import time
from statistics import mean

import httpx


def wait_for(read, predicate, timeout=65):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = read()
        if predicate(value):
            return value
        time.sleep(2)
    raise AssertionError(value)


def verify_metrics(client, m):
    """Recompute the SLI from individual status series at the same instant."""

    def query(expr):
        response = client.get(
            "http://127.0.0.1:9090/api/v1/query",
            params={"query": expr, "time": m["evaluated"]},
        )
        return response.raise_for_status().json()["data"]["result"]

    def close(key, expected):
        assert math.isclose(m[key], expected, rel_tol=1e-7, abs_tol=1e-7), (
            key,
            m[key],
            expected,
        )

    span = m["window"]
    series = query(f"rate(shop_requests_total[{span}])")
    rate = sum(float(r["value"][1]) for r in series)
    bad = sum(
        float(r["value"][1]) for r in series if r["metric"]["status"].startswith("5")
    )
    seconds = {"5m": 300, "15m": 900, "1h": 3600, "20s": 20}[span]
    close("total", rate * seconds)
    close("failed", bad * seconds)
    close("rps", rate)
    close("error", 100 * bad / rate)
    close("success", 100 * (1 - bad / rate))
    allowed = rate * seconds * (1 - m["slo"] / 100)
    burn = bad * seconds / allowed
    close("allowed", allowed)
    close("burn", burn)
    close("consumed", 100 * burn)
    close("remaining", 100 * (1 - burn))
    # Reconstruct the p95 estimate from cumulative bucket rates.
    buckets = sorted(
        (float(r["metric"]["le"]), float(r["value"][1]))
        for r in query(f"rate(shop_duration_seconds_bucket[{span}])")
    )
    rank = 0.95 * buckets[-1][1]
    low = prior = 0
    for high, n in buckets:
        if n >= rank:
            close("p95", 1000 * (low + (high - low) * (rank - prior) / (n - prior)))
            break
        low, prior = high, n
    seconds_rate = float(
        query(f"rate(shop_duration_seconds_sum[{span}])")[0]["value"][1]
    )
    close("mean", 1000 * seconds_rate / buckets[-1][1])
    if span == "20s":
        panels = (
            client.get("http://127.0.0.1:3000/api/dashboards/uid/dhruba")
            .raise_for_status()
            .json()["dashboard"]["panels"]
        )
        for panel, key in zip(
            panels, ("rps", "error", "success", "p95", "healthy"), strict=True
        ):
            close(key, float(query(panel["targets"][0]["expr"])[0]["value"][1]))
    print(
        "Verified",
        span,
        "SLI",
        round(m["success"], 3),
        "burn",
        round(burn, 2),
        "P95",
        round(m["p95"], 2),
    )


def run():
    client = httpx.Client(
        base_url="http://127.0.0.1:8000/api/", timeout=12, trust_env=False
    )

    def call(path, method="GET", body=None):
        r = client.request(method, path, json=body)
        r.raise_for_status()
        return r.json()

    assert call("lab/status")["mode"] == "normal"
    assert not any(
        x["service"] == "demo" and not x["resolved_at"] for x in call("incidents")
    )
    for window in ("5m", "15m", "1h"):
        verify_metrics(client, call("metrics/overview?window=" + window))
    assert any(p["success"] is not None for p in call("metrics/history")["points"])
    assert (
        client.post(
            "sites", json=dict(name="private", url="http://127.0.0.1", interval=15)
        ).status_code
        == 422
    )
    id = call(
        "sites",
        "POST",
        dict(
            name="Example domain",
            url="https://example.com/?dhruba=qa",
            interval=15,
            slo=99.5,
        ),
    )["id"]
    try:

        def read_site():
            return next(s for s in call("sites") if s["id"] == id)

        site = wait_for(read_site, lambda s: s["total"] >= 2)
        print(site)
        assert site["ok"] and site["success"] == 100
        call(f"sites/{id}", "PATCH", {"paused": True})
        time.sleep(18)
        assert read_site()["checked_at"] == site["checked_at"] and read_site()["paused"]
        call(f"sites/{id}", "PATCH", {"paused": False})
        assert wait_for(read_site, lambda s: s["total"] > site["total"])["ok"]
    finally:
        call(f"sites/{id}", "DELETE")
    assert all(s["id"] != id for s in call("sites"))
    for mode, rule in [
        ("errors", "Elevated HTTP errors"),
        ("latency", "High latency"),
        ("outage", "Service unavailable"),
    ]:
        ids = {i["id"] for i in call("incidents")}

        def current(ids=ids):
            return [
                i
                for i in call("incidents")
                if i["id"] not in ids and i["service"] == "demo"
            ]

        try:
            call("lab/start", "POST", {"mode": mode, "percent": 25})
            found = wait_for(
                current, lambda rows, rule=rule: any(i["rule"] == rule for i in rows)
            )
            row = next(i for i in found if i["rule"] == rule)
            detail = call("incidents/" + str(row["id"]))
            logs = detail["evidence"]["logs"]
            print(mode, row["id"], row["triggering_value"])
            assert row["status"] == "ACTIVE"
            assert any(
                l["duration_ms"] >= 1000
                if mode == "latency"
                else l["status"] == (500 if mode == "errors" else 503)
                for l in logs
            )
            time.sleep(11)
            assert len([i for i in current() if i["rule"] == rule]) == 1
            assert call("incidents/" + str(row["id"]))["updated_at"] > row["updated_at"]
            lab = call("lab/status")
            assert lab["healthy"] == (mode != "outage")
            verify_metrics(client, {**lab["impact"], "healthy": lab["healthy"]})
        finally:
            call("lab/restore", "POST")
        assert not call("incidents/" + str(row["id"]))["resolved_at"]
        resolved = wait_for(
            current, lambda rows: all(i["status"] == "RESOLVED" for i in rows)
        )
        assert all(i["recovery_duration"] > 0 for i in resolved)
        for item in resolved:
            events = call("incidents/" + str(item["id"]))["events"]
            assert [event["kind"] for event in events][-2:] == [
                "RECOVERING",
                "RESOLVED",
            ]
            assert events[-1]["timestamp"] - events[-2]["timestamp"] >= 4
            assert sum(event["kind"] == "RESTORE" for event in events) == 1
        print("Verified", [(i["rule"], i["recovery_duration"]) for i in resolved])
    overview = call("metrics/overview")
    assert overview["healthy"] and overview["failed"] > 0
    times = [
        i["resolved_at"] - i["detected_at"]
        for i in call("incidents")
        if i["service"] == "demo" and i["resolved_at"]
    ]
    assert math.isclose(overview["mttr"], mean(times))
    print("Verified MTTR", mean(times), "from", len(times), "resolved incidents")


if __name__ == "__main__":
    run()
