"""Exercise the actual SDK serializer and Prometheus adapter without network calls."""

import asyncio
import json
import time

import httpx
import pytest
from app import ai, prom


def test_gemini_sdk(monkeypatch):
    sample = ai.Analysis(
        incident_summary="Elevated error rate",
        suspected_root_cause="Unknown",
        supporting_evidence=["HTTP 500"],
        reliability_impact="Budget exceeded",
        recommended_actions=["Review server logs"],
        uncertainty_notes="Only one sample",
    )

    async def send(self, request, **kwargs):
        assert request.url.host == "generativelanguage.googleapis.com"
        body = json.loads(request.content)
        assert "HTTP 500" in str(body["contents"])
        assert body["generationConfig"]["responseMimeType"] == "application/json"
        assert "incident_summary" in str(body["generationConfig"]["responseJsonSchema"])
        return httpx.Response(
            200,
            request=request,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [{"text": sample.model_dump_json()}],
                            "role": "model",
                        },
                        "finishReason": "STOP",
                    }
                ]
            },
        )

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    result = asyncio.run(ai.generate("test-only", {"logs": ["HTTP 500"]}))
    assert ai.Analysis.model_validate_json(result) == sample


def test_prometheus_missing_samples():
    def handle(req):
        expr = req.url.params["query"]
        value = str(time.time()) if expr.startswith("timestamp") else "1"
        data = [{"value": [time.time(), value]}] if "up{" in expr else []
        return httpx.Response(200, json={"data": {"result": data}})

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as client:
            snapshot = await prom.snapshot(client, "5m", 99.9)
            assert snapshot["success"] is None and snapshot["burn"] is None

    asyncio.run(run())


def test_old_scrape():
    async def run():
        mock = httpx.MockTransport(
            lambda _: httpx.Response(
                200, json={"data": {"result": [{"value": [0, "1"]}]}}
            )
        )
        async with httpx.AsyncClient(transport=mock) as client:
            with pytest.raises(httpx.RequestError):
                await prom.snapshot(client, "20s", 99.9)

    asyncio.run(run())
