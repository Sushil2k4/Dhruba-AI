import asyncio
import ipaddress
import logging
import socket
import sqlite3
import time
from urllib.parse import urljoin

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from . import db, incidents
from .config import RecordId, Target, Window
from .reliability import calculate

router = APIRouter(prefix="/api/sites", tags=["External probes"])
pending: dict[int, asyncio.Task] = {}


class Website(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid", strict=True)
    name: str = Field(min_length=1, max_length=60, pattern=r"^[^\x00-\x1f\x7f]+$")
    url: str = Field(min_length=8, max_length=2048)
    interval: int = Field(ge=15, le=3600)
    slo: Target = 99.9


class Change(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    paused: bool


def public(ip):
    addr = ipaddress.ip_address(ip)
    if (
        not addr.is_global
        or addr.is_multicast
        or addr.is_reserved
        or addr.is_link_local
    ):
        return False
    if addr.version == 6:
        return addr in ipaddress.ip_network("2000::/3") and not (
            addr.sixtofour or addr.teredo or addr.is_site_local
        )
    return ip != "168.63.129.16" and addr not in ipaddress.ip_network("192.0.0.0/24")


async def destination(raw):
    # Fragments never reach the server. Avoid duplicating checks by fragment.
    if len(raw) > 2048 or any(ord(ch) < 33 or ord(ch) == 127 for ch in raw):
        raise ValueError("Invalid URL")
    url = httpx.URL(raw).copy_with(fragment=None)
    if (
        url.scheme not in ("https", "http")
        or not url.host
        or url.userinfo
        or url.port is not None
        or "%" in url.host
        or "\\" in raw
    ):
        raise ValueError("Use public HTTP(S) URLs on default ports without credentials")
    answers = await asyncio.get_running_loop().getaddrinfo(
        url.raw_host.decode(),
        443 if url.scheme == "https" else 80,
        type=socket.SOCK_STREAM,
    )
    ips = [a[4][0] for a in answers]
    if not ips or not all(map(public, ips)):
        raise ValueError("Non-public address")
    return url, min(ips, key=lambda ip: ":" in ip)


async def probe(raw):
    # Pin the socket destination. Host and TLS certificate still use the DNS name.
    async with asyncio.timeout(10):
        for _ in range(4):
            url, ip = await destination(raw)
            async with httpx.AsyncClient(trust_env=False, timeout=4) as client:
                async with client.stream(
                    "GET",
                    url.copy_with(host=ip),
                    headers={"Host": url.netloc.decode()},
                    extensions={"sni_hostname": url.raw_host.decode()},
                ) as r:
                    if r.has_redirect_location:
                        raw = urljoin(str(url), r.headers["location"])
                        continue
                    return r.is_success, f"HTTP {r.status_code}"
    return False, "Redirect limit"


@router.post("", status_code=201)
async def add(site: Website):
    try:
        url, _ = await asyncio.wait_for(destination(site.url), 5)
    except (ValueError, OSError, httpx.InvalidURL, UnicodeError):
        raise HTTPException(
            422,
            "Enter a resolvable public HTTP(S) address on its default port, without credentials.",
        )
    with db.db() as con:
        if con.execute("SELECT count(*) FROM sites").fetchone()[0] >= 12:
            raise HTTPException(409, "Limit of 12 monitors reached")
        try:
            id = con.execute(
                "INSERT INTO sites(name,url,interval,slo) VALUES(?,?,?,?)",
                (site.name, str(url), site.interval, site.slo),
            ).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409, "This URL is already monitored")
    return {"id": id}


def availability(con, site, window):
    since = time.time() - {"5m": 300, "15m": 900, "1h": 3600}[window]
    n, ok = con.execute(
        "SELECT count(*),sum(ok) FROM probes WHERE site=? AND timestamp>?",
        (site["id"], since),
    ).fetchone()
    return {
        "total": n,
        "window": window,
        "slo": site["slo"],
        **calculate(n, n - (ok or 0), site["slo"]),
    }


@router.get("")
async def sites(window: Window = "5m"):
    with db.db() as con:
        return [
            {**s, **availability(con, s, window)}
            for s in con.execute("SELECT * FROM sites")
        ]


@router.patch("/{id}")
async def change(id: RecordId, body: Change):
    with db.db() as con:
        current = con.execute("SELECT paused FROM sites WHERE id=?", (id,)).fetchone()
        if not current:
            raise HTTPException(404, "Unknown website")
        if current["paused"] == body.paused:
            return body
        con.execute("UPDATE sites SET paused=? WHERE id=?", (body.paused, id))
    if body.paused and id in pending:
        pending[id].cancel()
    incidents.streaks.pop((f"site-{id}", "Website unavailable"), None)
    return body


@router.delete("/{id}")
async def remove(id: RecordId):
    key = f"site-{id}"
    with db.db() as con:
        if not con.execute("DELETE FROM sites WHERE id=?", (id,)).rowcount:
            raise HTTPException(404, "Unknown website")
        con.execute("DELETE FROM probes WHERE site=?", (id,))
        for row in con.execute(
            "SELECT id FROM incidents WHERE service=? AND resolved_at IS NULL", (key,)
        ):
            incidents.record(
                con,
                row[0],
                "REMOVED",
                "Monitor removed without verified recovery. Excluded from MTTR.",
                time.time(),
            )
    if id in pending:
        pending[id].cancel()
    incidents.streaks.pop((key, "Website unavailable"), None)
    return {"removed": id}


async def check(site):
    id = site["id"]
    start = time.monotonic()
    try:
        ok, detail = await probe(site["url"])
    except (ValueError, httpx.InvalidURL, UnicodeError):
        ok, detail = False, "Destination blocked"
    except (OSError, httpx.HTTPError) as exc:
        ok, detail = False, type(exc).__name__
    duration = round(1000 * (time.monotonic() - start), 1)
    now = time.time()
    with db.db() as con:
        if not con.execute(
            "UPDATE sites SET ok=?,detail=?,checked_at=?,duration=? WHERE id=? AND paused=0",
            (ok, detail, now, duration, id),
        ).rowcount:
            return
        con.execute(
            "INSERT INTO probes VALUES(?,?,?,?,?)", (id, now, ok, detail, duration)
        )
        con.execute("DELETE FROM probes WHERE site=? AND timestamp<?", (id, now - 3600))
        sample = availability(con, site, "5m")
        sample["logs"] = [
            dict(r)
            for r in con.execute(
                "SELECT timestamp,detail,duration FROM probes WHERE site=? ORDER BY timestamp DESC LIMIT 5",
                (id,),
            )
        ]
    incidents.evaluate(
        f"site-{id}",
        site["name"],
        "Website unavailable",
        "probe failure",
        int(not ok),
        0,
        sample,
        True,
    )


async def loop():
    try:
        while True:
            for id, task in list(pending.items()):
                if task.done():
                    pending.pop(id)
                    if not task.cancelled() and task.exception():
                        logging.error(
                            "Website check failed: %s", type(task.exception()).__name__
                        )
            with db.db() as con:
                for s in con.execute(
                    "SELECT * FROM sites WHERE paused=0 AND (checked_at IS NULL OR checked_at+interval<=?)",
                    (time.time(),),
                ):
                    if s["id"] not in pending:
                        pending[s["id"]] = asyncio.create_task(check(dict(s)))
            await asyncio.sleep(1)
    finally:
        for task in pending.values():
            task.cancel()
        await asyncio.gather(*pending.values(), return_exceptions=True)
        pending.clear()
