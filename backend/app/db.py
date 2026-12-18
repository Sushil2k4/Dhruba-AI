import os
import sqlite3
from contextlib import contextmanager

from .config import Settings

PATH = os.getenv("DB_PATH", "monitor.db")


@contextmanager
def db():
    conn = sqlite3.connect(PATH)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init():
    with db() as con:
        con.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, config TEXT);
        CREATE TABLE IF NOT EXISTS incidents(
          id INTEGER PRIMARY KEY, service TEXT, service_name TEXT, rule TEXT,
          severity TEXT, status TEXT, detected_at REAL, resolved_at REAL, recovery_duration REAL,
          metric TEXT, threshold REAL, triggering_value REAL, latest REAL, updated_at REAL, evidence TEXT);
        CREATE UNIQUE INDEX IF NOT EXISTS open_incident ON incidents(service, rule) WHERE resolved_at IS NULL;
        CREATE TABLE IF NOT EXISTS events(
          id INTEGER PRIMARY KEY, incident_id INTEGER, kind TEXT, timestamp REAL, description TEXT);
        CREATE TABLE IF NOT EXISTS analyses(
          incident_id INTEGER PRIMARY KEY, model TEXT, result TEXT, created_at REAL);
        CREATE TABLE IF NOT EXISTS sites(
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, url TEXT UNIQUE, interval INTEGER, slo REAL,
          paused INTEGER DEFAULT 0, checked_at REAL, detail TEXT, ok INTEGER, duration REAL);
        CREATE TABLE IF NOT EXISTS probes(site INTEGER, timestamp REAL, ok INTEGER, detail TEXT, duration REAL);
        CREATE INDEX IF NOT EXISTS by_site ON probes(site,timestamp);
        """)
        con.execute(
            "INSERT OR IGNORE INTO settings VALUES (1,?)",
            (Settings().model_dump_json(),),
        )


def settings():
    with db() as con:
        return Settings.model_validate_json(
            con.execute("SELECT config FROM settings").fetchone()[0]
        )


def mttr(service="demo"):
    with db() as con:
        return con.execute(
            "SELECT avg(recovery_duration) FROM incidents WHERE service=? AND resolved_at IS NOT NULL",
            (service,),
        ).fetchone()[0]
