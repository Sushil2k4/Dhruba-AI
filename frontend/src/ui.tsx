import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { usePoll, code, fmt, type Incident, type Stats } from "./api";
import type { ReactNode } from "react";
export function Wait({ error }: { error?: string }) {
  return (
    <div role="status" className={error ? "alert" : "loading"}>
      {error || "Reading observations…"}
    </div>
  );
}
export function Health({ ok }: { ok: boolean }) {
  return (
    <span className={"health " + (ok ? "" : "bad")}>
      <i className="dot" />
      {ok ? "Healthy" : "Unhealthy"}
    </span>
  );
}
export function Tile({
  title,
  value,
  sub,
}: {
  title: string;
  value: string;
  sub?: ReactNode;
}) {
  return (
    <div className="tile">
      <small>{title}</small>
      <b>{value}</b>
      {sub && <small>{sub}</small>}
    </div>
  );
}
export function Metrics({ m }: { m: Stats }) {
  return (
    <div className="tiles">
      <Tile
        title="Request success"
        value={fmt(m.success, "%", 3)}
        sub={m.objective}
      />
      <Tile
        title="HTTP error rate"
        value={fmt(m.error, "%")}
        sub={
          m.failed == null ? "No samples" : "≈ " + fmt(m.failed, " failed", 0)
        }
      />
      <Tile
        title="P95 latency"
        value={fmt(m.p95, " ms", 1)}
        sub={"Avg " + fmt(m.mean, " ms", 1)}
      />
      <Tile
        title="Throughput"
        value={fmt(m.rps, "/s")}
        sub={"≈ " + fmt(m.total, " requests", 0)}
      />
    </div>
  );
}
export function OpenIncidents({ demo = false }: { demo?: boolean }) {
  const { data, error } = usePoll<Incident[]>("incidents");
  const items = data?.filter(
    (x) => !x.resolved_at && !x.archived && (!demo || x.service === "demo"),
  );
  return (
    <section className="panel">
      <div className="row">
        <h3>Open incidents {items && "· " + items.length}</h3>
        <Link className="textlink" to="/incidents">
          View history →
        </Link>
      </div>
      {!items ? (
        <Wait error={error} />
      ) : items.length ? (
        items.map((i) => (
          <Link key={i.id} to={"/incidents?id=" + i.id} className="item row">
            <span className="mono">{code(i.id)}</span>
            <strong>{i.rule}</strong>
            <span>{i.service_name}</span>
            <span className="bad mono">{i.status}</span>
            <ChevronRight size={16} />
          </Link>
        ))
      ) : (
        <p>No open incidents.</p>
      )}
    </section>
  );
}
