"""Bounded, fixed-destination load for the local Compose network."""

import asyncio
import os
import random
from pathlib import Path

import httpx


async def send(client, slots):
    async with slots:
        method, path = random.choice(
            [("GET", "/api/products"), ("GET", "/api/orders"), ("POST", "/api/orders")]
        )
        try:
            response = await client.request(
                method, path, json={"product_id": 1} if method == "POST" else None
            )
            # A simulated 500 still confirms that the generator is delivering traffic.
            Path("/tmp/traffic-response").touch()
            print(method, path, response.status_code, response.elapsed.total_seconds())
        except httpx.HTTPError as exc:
            print(method, path, type(exc).__name__)


async def run():
    rate = min(5, max(1, int(os.getenv("TRAFFIC_RPS", "4"))))
    slots = asyncio.Semaphore(12)
    async with (
        httpx.AsyncClient(
            base_url="http://demo:8001", trust_env=False, timeout=4
        ) as client,
        asyncio.TaskGroup() as group,
    ):
        while True:
            if not slots.locked():
                group.create_task(send(client, slots))
            await asyncio.sleep(1 / rate)


if __name__ == "__main__":
    asyncio.run(run())
