import json
import time

from .db import db

# Streaks restart conservatively on process restart. Open incidents survive.
streaks = {}


def record(con, id, kind, description, now):
    con.execute(
        "INSERT INTO events(incident_id,kind,timestamp,description) VALUES(?,?,?,?)",
        (id, kind, now, description),
    )


def evaluate(service, name, rule, metric, value, threshold, evidence, critical=False):
    key = (service, rule)
    if value is None:
        streaks.pop(key, None)
        return
    now = time.time()
    prev = streaks.get(key, 0)
    bad = value > threshold
    count = max(prev, 0) + 1 if bad else min(prev, 0) - 1
    streaks[key] = count
    with db() as con:
        row = con.execute(
            "SELECT * FROM incidents WHERE service=? AND rule=? AND resolved_at IS NULL",
            key,
        ).fetchone()
        if not row:
            if count < 2:
                return
            id = con.execute(
                """INSERT INTO incidents(service,service_name,rule,severity,status,detected_at,
                metric,threshold,triggering_value,latest,updated_at,evidence)
                VALUES(?,?,?,?,'ACTIVE',?,?,?,?,?,?,?)""",
                (
                    service,
                    name,
                    rule,
                    "Critical" if critical else "Warning",
                    now,
                    metric,
                    threshold,
                    value,
                    value,
                    now,
                    json.dumps(evidence),
                ),
            ).lastrowid
            record(
                con,
                id,
                "ACTIVE",
                f"Two consecutive violations · {metric} {value:.3f} > {threshold} ({evidence['window']})",
                now,
            )
            return
        id = row["id"]
        con.execute(
            "UPDATE incidents SET latest=?,updated_at=? WHERE id=?", (value, now, id)
        )
        if bad and row["status"] == "RECOVERING":
            state, reason = "ACTIVE", "Violation returned during verification"
        elif count == -1:
            state, reason = (
                "RECOVERING",
                "First healthy evaluation · awaiting confirmation",
            )
        elif count <= -2:
            state, reason = "RESOLVED", "Two consecutive healthy evaluations verified"
            con.execute(
                "UPDATE incidents SET resolved_at=?, recovery_duration=? WHERE id=?",
                (now, now - row["detected_at"], id),
            )
        else:
            return
        con.execute("UPDATE incidents SET status=? WHERE id=?", (state, id))
        record(con, id, state, reason, now)


def list_incidents():
    with db() as con:
        return [
            dict(r)
            for r in con.execute("""SELECT id,service,service_name,rule,severity,status,detected_at,
            resolved_at,recovery_duration,metric,threshold,triggering_value,latest,updated_at,
            EXISTS(SELECT 1 FROM events WHERE incident_id=incidents.id AND kind='REMOVED') AS archived
            FROM incidents ORDER BY resolved_at IS NULL DESC,id DESC""")
        ]


def get(id):
    with db() as con:
        row = con.execute("SELECT * FROM incidents WHERE id=?", (id,)).fetchone()
        if not row:
            return None
        events = [
            dict(r)
            for r in con.execute(
                "SELECT * FROM events WHERE incident_id=? ORDER BY id", (id,)
            )
        ]
        analysis = con.execute(
            "SELECT * FROM analyses WHERE incident_id=?", (id,)
        ).fetchone()
        return {
            **row,
            "events": events,
            "archived": any(e["kind"] == "REMOVED" for e in events),
            "evidence": json.loads(row["evidence"]),
            "analysis": json.loads(analysis["result"]) if analysis else None,
            "model": analysis["model"] if analysis else None,
        }
