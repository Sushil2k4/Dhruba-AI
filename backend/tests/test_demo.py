import asyncio
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "demo-app"))
import main


def test_faults(monkeypatch):
    asyncio.run(exercise(monkeypatch))


async def exercise(monkeypatch):
    monkeypatch.delenv("LOCAL_DEMO", raising=False)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=main.app), base_url="http://testserver"
    ) as client:

        def fault(mode):
            return client.post("/fault", json={"mode": mode, "delay": 500})

        assert (await fault("errors")).status_code == 403
        monkeypatch.setenv("LOCAL_DEMO", "true")
        try:
            assert (await fault("outage")).is_success
            assert (await client.get("/health")).status_code == 503
            assert (await client.get("/api/products")).status_code == 503
            assert (await fault("latency")).is_success
            assert (await client.get("/api/products")).elapsed.total_seconds() >= 0.5
            monkeypatch.setattr(main.random, "random", lambda: 0)
            assert (await fault("errors")).is_success
            assert (await client.get("/api/orders")).status_code == 500
            assert (
                'shop_requests_total{route="/api/orders",status="500"} 1.0'
                in (await client.get("/metrics")).text
            )
        finally:
            await fault("normal")
        assert (await client.get("/health")).is_success
        assert (await client.get("/api/orders")).is_success
