import asyncio

import httpx
import pytest
from app import ai, db, incidents, prom, sites
from app.reliability import calculate
from fastapi import HTTPException
from pydantic import ValidationError


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "PATH", str(tmp_path / "test.db"))
    db.init()
    incidents.streaks.clear()


def test_budget():
    normal = calculate(2000, 1, 99.9)
    assert normal["allowed"] == pytest.approx(2)
    assert normal["success"] == 99.95
    assert normal["error"] == 0.05
    assert normal["remaining"] == 50 and normal["burn"] == 0.5
    assert calculate(1000, 1, 99.9)["remaining"] == 0
    assert calculate(1000, 2, 99.9)["remaining"] == -100
    assert calculate(1000, 2, 99.9)["objective"] == "Objective violated"
    assert calculate(1000, 0, 99.9)["objective"] == "Meeting objective"


@pytest.mark.parametrize("total,failed", [(0, 0), (None, None), (100, None), (4, 5)])
def test_no_information(total, failed):
    assert calculate(total, failed, 99)["burn"] is None
    assert prom.number("NaN") is None


def sample(value):
    incidents.evaluate(
        "demo",
        "test",
        "Errors",
        "error",
        value,
        5,
        {"window": "20s", "logs": [{"status": 500}]},
    )


def test_verified_recovery(monkeypatch):
    now = 1000
    monkeypatch.setattr(incidents.time, "time", lambda: now)
    for n in (7, None, 9, 5, 12):
        sample(n)
    assert not incidents.list_incidents()
    sample(14)
    sample(18)
    assert db.mttr() is None
    assert len(incidents.list_incidents()) == 1
    assert incidents.get(1)["latest"] == 18
    sample(0)
    assert incidents.get(1)["status"] == "RECOVERING"
    sample(20)
    assert incidents.get(1)["status"] == "ACTIVE"
    now += 10
    sample(0)
    sample(0)
    assert incidents.get(1)["status"] == "RESOLVED"
    assert db.mttr() == 10
    sample(10)
    sample(20)
    now += 30
    sample(0)
    sample(0)
    assert db.mttr() == 20


def test_ai(monkeypatch):
    sample(12)
    sample(17)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    with pytest.raises(HTTPException) as err:
        asyncio.run(ai.analyze(1))
    assert err.value.status_code == 503
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    with pytest.raises(ValidationError):
        ai.Analysis.model_validate({})

    async def malformed(*args):
        return "invalid"

    monkeypatch.setattr(ai, "generate", malformed)
    with pytest.raises(HTTPException) as err:
        asyncio.run(ai.analyze(1))
    assert err.value.status_code == 502
    assert incidents.get(1)["analysis"] is None
    calls = []

    async def generate(key, payload):
        calls.append(payload)
        assert payload["evidence"]["logs"][0]["status"] == 500
        assert key not in str(payload)
        return ai.Analysis(
            incident_summary="Errors",
            suspected_root_cause="Unknown",
            supporting_evidence=["500"],
            reliability_impact="Above threshold",
            recommended_actions=["Inspect logs"],
            uncertainty_notes="Limited evidence",
        ).model_dump_json()

    monkeypatch.setattr(ai, "generate", generate)
    asyncio.run(ai.analyze(1))
    assert incidents.get(1)["status"] == "INVESTIGATING"
    sample(0)
    sample(0)
    assert "Verified observations" in asyncio.run(ai.report(1))
    assert len(calls) == 1
    assert incidents.get(1)["triggering_value"] == 17


@pytest.mark.parametrize(
    "url",
    [
        "http://127.0.0.1",
        "https://10.1.2.3",
        "http://[::1]",
        "http://169.254.169.254/",
        "http://[::ffff:127.0.0.1]",
        "http://user:pw@host",
        "file:///etc/hosts",
        "http://example.com:8080",
        "http://224.0.0.1",
    ],
)
def test_address_policy(url):
    with pytest.raises((ValueError, OSError)):
        asyncio.run(sites.destination(url))


def test_redirect(monkeypatch):
    seen = []

    def redirect(req):
        seen.append(str(req.url))
        return httpx.Response(302, headers={"location": "http://127.0.0.1/"})

    client = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **k: client(transport=httpx.MockTransport(redirect)),
    )
    with pytest.raises(ValueError):
        asyncio.run(sites.probe("https://1.1.1.1/"))
    assert seen == ["https://1.1.1.1/"]


def test_site_lifecycle(monkeypatch):
    async def run():
        site = sites.Website(name="Example", url="https://1.1.1.1", interval=30)
        await sites.add(site)
        outcomes = iter([False, False, True, True])

        async def probe(url):
            ok = next(outcomes)
            return ok, "HTTP 200" if ok else "HTTP 500"

        monkeypatch.setattr(sites, "probe", probe)
        for _ in range(4):
            await sites.check((await sites.sites())[0])
        assert (await sites.sites())[0]["success"] == 50
        assert incidents.get(1)["status"] == "RESOLVED"
        assert db.mttr() is None

    asyncio.run(run())
