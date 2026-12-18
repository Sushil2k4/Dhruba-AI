"""API boundary, state transitions and export regressions. No network calls."""

import asyncio
import json

import httpx
import pytest
from app import ai, db, incidents, main, monitor, prom, sites
from app.config import Settings
from fastapi import HTTPException


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "PATH", str(tmp_path / "test.db"))
    db.init()
    incidents.streaks.clear()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)


def request(path, method="GET", **kwargs):
    async def run():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://localhost/api/"
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(run())


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "incidents/"),
        ("POST", "incidents/{}/analyze"),
        ("POST", "incidents/{}/postmortem"),
        ("PATCH", "sites/"),
        ("DELETE", "sites/"),
    ],
)
def test_id_limits(method, path):
    n = "9" * 30
    assert (
        request(
            path.format(n) if "{}" in path else path + n, method, json={"paused": True}
        ).status_code
        == 422
    )


@pytest.mark.parametrize(
    "body",
    [
        {"error_threshold": True},
        {"latency_threshold": -1},
        {"evaluation_window": 10},
        {"slo": 100},
        {"unknown": 42},
    ],
)
def test_invalid_settings(body):
    assert request("settings", "PATCH", json=body).status_code == 422
    assert db.settings() == Settings()


def test_origins_and_lab(monkeypatch):
    assert request("health", headers={"Host": "untrusted.invalid"}).status_code == 400
    assert (
        request(
            "lab/restore", "POST", headers={"Origin": "https://untrusted.invalid"}
        ).status_code
        == 403
    )
    monkeypatch.setattr(main, "LOCAL", False)
    assert request("lab/start", "POST", json={"mode": "errors"}).status_code == 403
    assert (
        request("lab/start", "POST", json={"mode": "errors", "percent": 70}).status_code
        == 422
    )
    assert (
        request(
            "lab/start", "POST", json={"mode": "errors", "target": "elsewhere"}
        ).status_code
        == 422
    )
    assert request("lab/restore", "POST").status_code == 403
    assert request("metrics/overview?window=7d").status_code == 422
    assert request("incidents/789/postmortem", "POST").status_code == 404


def test_valid_partial_settings():
    incidents.streaks[("demo", "Error budget risk")] = 1
    incidents.streaks[("demo", "High latency")] = 1
    response = request(
        "settings",
        "PATCH",
        json={"slo": 99.5},
        headers={"Origin": "http://localhost:5173"},
    )
    assert response.status_code == 200
    assert ("demo", "Error budget risk") not in incidents.streaks
    assert ("demo", "High latency") in incidents.streaks
    assert (
        request("settings", "PATCH", json={"latency_threshold": 800}).json()["slo"]
        == 99.5
    )


def incident():
    for _ in range(2):
        incidents.evaluate(
            "demo",
            "[name](link)",
            "High latency",
            "p95",
            500,
            400,
            {"window": "20s", "logs": [{"duration_ms": 500}]},
        )


def test_first_request_is_markdown(monkeypatch):
    incident()
    assert request("incidents/1/postmortem", "POST").status_code == 409
    for _ in range(2):
        incidents.evaluate(
            "demo", "test", "High latency", "p95", 100, 400, {"window": "20s"}
        )
    assert request("incidents/1/postmortem", "POST").status_code == 503
    monkeypatch.setenv("GEMINI_API_KEY", "not-a-real-key")
    calls = []

    async def generate(key, payload):
        calls.append(payload)
        return json.dumps(
            dict(
                incident_summary="Slow",
                suspected_root_cause="Unknown",
                supporting_evidence=["500 ms"],
                reliability_impact="High latency",
                recommended_actions=["Check logs"],
                uncertainty_notes="Sparse data",
            )
        )

    monkeypatch.setattr(ai, "generate", generate)
    report = request("incidents/1/postmortem", "POST")
    assert (
        report.status_code == 200
        and "Check logs" in report.text
        and "[name](link)" not in report.text
    )
    assert request("incidents/1/postmortem", "POST").text == report.text
    assert request("incidents/1/analyze", "POST").json()["incident_summary"] == "Slow"
    assert len(calls) == 1 and calls[0]["evidence"]["logs"][0]["duration_ms"] == 500


@pytest.mark.parametrize(
    "code,expected", [(429, 429), (503, 503), (504, 504), (403, 502)]
)
def test_provider_errors(monkeypatch, code, expected):
    incident()
    monkeypatch.setenv("GEMINI_API_KEY", "private-test-marker")

    async def fail(key, payload):
        error = RuntimeError(key)
        error.code = code
        raise error

    monkeypatch.setattr(ai, "generate", fail)
    response = request("incidents/1/analyze", "POST")
    assert (
        response.status_code == expected and "private-test-marker" not in response.text
    )
    assert incidents.get(1)["analysis"] is None


def test_no_double_evaluation(monkeypatch):
    async def run():
        async def health(client):
            return True

        async def snapshot(client, window, slo):
            return {"scrape": 42, "window": window, "total": 20, "p95": 700}

        monkeypatch.setattr(monitor, "check_health", health)
        monkeypatch.setattr(prom, "snapshot", snapshot)
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(lambda req: httpx.Response(200, json=[]))
        ) as c:
            last = await monitor.observe(c, None)
            await monitor.observe(c, last)
            assert not incidents.list_incidents()

    asyncio.run(run())


def test_mixed_dns(monkeypatch):
    async def run():
        async def dns(*args, **kw):
            return [
                (None, None, None, None, (ip, 443)) for ip in ["1.1.1.1", "192.168.1.1"]
            ]

        monkeypatch.setattr(asyncio.get_running_loop(), "getaddrinfo", dns)
        with pytest.raises(ValueError):
            await sites.destination("https://test.invalid")

    asyncio.run(run())


def test_redirect_pin(monkeypatch):
    async def run():
        names = []

        async def dns(host, *args, **kw):
            names.append(host)
            return [
                (
                    None,
                    None,
                    None,
                    None,
                    ("1.1.1.1" if len(names) == 1 else "10.0.0.1", 443),
                )
            ]

        monkeypatch.setattr(asyncio.get_running_loop(), "getaddrinfo", dns)

        def handler(req):
            assert req.url.host == "1.1.1.1" and req.headers["host"] == "example.org"
            assert req.extensions["sni_hostname"] == "example.org"
            return httpx.Response(302, headers={"location": "/redirected"})

        client = httpx.AsyncClient
        monkeypatch.setattr(
            httpx,
            "AsyncClient",
            lambda **kwargs: client(transport=httpx.MockTransport(handler)),
        )
        with pytest.raises(ValueError):
            await sites.probe("https://example.org/")
        assert names == ["example.org", "example.org"]

    asyncio.run(run())


def test_site_pause_and_archive(monkeypatch):
    async def run():
        cfg = sites.Website(name="QA", url="https://1.1.1.1/#top", interval=15)
        await sites.add(cfg)
        with pytest.raises(HTTPException) as err:
            await sites.add(cfg.model_copy(update={"url": "https://1.1.1.1/"}))
        assert err.value.status_code == 409
        site = (await sites.sites())[0]

        async def fail(url):
            return False, "Timeout"

        monkeypatch.setattr(sites, "probe", fail)
        await sites.check(site)
        await sites.change(1, sites.Change(paused=True))
        await sites.check(site)
        assert (await sites.sites())[0]["total"] == 1
        await sites.change(1, sites.Change(paused=False))
        await sites.check(site)
        assert not incidents.list_incidents()
        await sites.check(site)
        await sites.remove(1)
        assert incidents.get(1)["archived"]
        assert not incidents.get(1)["resolved_at"] and not await sites.sites()

    asyncio.run(run())


def test_malformed_prometheus(monkeypatch):
    async def run():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(
                lambda r: httpx.Response(200, json={"data": {"result": [{}]}})
            )
        ) as client:
            monkeypatch.setattr(main.app.state, "client", client, raising=False)
            with pytest.raises(HTTPException) as err:
                await main.overview()
            assert err.value.status_code == 503

    asyncio.run(run())
