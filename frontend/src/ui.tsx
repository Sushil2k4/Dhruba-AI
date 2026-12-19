import { Link } from "react-router-dom";
import { useState } from "react";
import {
  Activity,
  LoaderCircle,
  CircleAlert,
  ChevronRight,
  Clock3,
  CircleCheck,
  TriangleAlert,
  SatelliteDish,
  type LucideIcon,
} from "lucide-react";
import {
  usePoll,
  code,
  fmt,
  type Metric,
  type Incident,
  type Stats,
} from "./api";
import type { ReactNode } from "react";
export function Wait({ error }: { error?: string }) {
  return (
    <div role="status" className={error ? "alert" : "loading"}>
      {error ? <CircleAlert size={20} /> : <LoaderCircle size={20} />}
      {error || "Reading observations…"}
    </div>
  );
}
export function Health({ ok }: { ok: boolean }) {
  return (
    <span className={"health " + (ok ? "" : "bad")}>
      <i className="dot" />
      {ok ? "Health check passing" : "Health check failing"}
    </span>
  );
}
export function Tile({
  title,
  value,
  sub,
  icon: Icon,
  trend,
  warn,
}: {
  title: string;
  value: string;
  sub?: ReactNode;
  icon?: LucideIcon;
  trend?: Metric[];
  warn?: boolean;
}) {
  return (
    <div className={"tile" + (warn ? " warn" : "")}>
      <small>
        {Icon && <Icon size={16} />}
        {title}
      </small>
      {trend && <Trend values={trend} />}

      <b key={value}>{value}</b>
      {sub && <small>{sub}</small>}
    </div>
  );
}
function Trend({ values }: { values: Metric[] }) {
  const points = values.filter((v): v is number => v != null);
  if (points.length < 3 || points.length !== values.length) return null;
  const min = Math.min(...points),
    max = Math.max(...points);
  const line = points
    .map((n, i) =>
      [
        (i * 72) / (points.length - 1),
        max === min ? 14 : 25 - (22 * (n - min)) / (max - min),
      ].join(","),
    )
    .join(" ");
  return (
    <svg className="trend" viewBox="-2 0 76 28" role="img">
      <title>
        {points.length} recent samples · {fmt(min, "", 3)} to {fmt(max, "", 3)}
      </title>
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Metrics({
  m,
  highError,
  highLatency,
}: {
  m: Stats;
  highError?: boolean;
  highLatency?: boolean;
}) {
  // Retain one observation per distinct scrape in this view only.
  const [samples, retain] = useState([m]);
  const last = samples[samples.length - 1];
  if (
    last.window !== m.window ||
    last.scrape > m.scrape ||
    m.scrape - last.scrape > 15
  )
    retain([m]);
  else if (last.scrape < m.scrape) retain([...samples.slice(-23), m]);
  return (
    <div className="tiles">
      <Tile
        title="Request success"
        icon={CircleCheck}
        trend={samples.map((p) => p.success)}
        warn={m.success != null && m.success < m.slo}
        value={fmt(m.success, "%", 3)}
        sub={m.objective}
      />
      <Tile
        title="HTTP error rate"
        icon={TriangleAlert}
        trend={samples.map((p) => p.error)}
        warn={highError}
        value={fmt(m.error, "%")}
        sub={
          m.failed == null ? "No samples" : "≈ " + fmt(m.failed, " failed", 0)
        }
      />
      <Tile
        title="P95 latency"
        icon={Clock3}
        trend={samples.map((p) => p.p95)}
        warn={highLatency}
        value={fmt(m.p95, " ms", 1)}
        sub={"Avg " + fmt(m.mean, " ms", 1)}
      />
      <Tile
        title="Throughput"
        icon={Activity}
        trend={samples.map((p) => p.rps)}
        value={fmt(m.rps, "/s")}
        sub={"≈ " + fmt(m.total, " requests", 0)}
      />
    </div>
  );
}
export function OpenIncidents() {
  const query = usePoll<Incident[]>("incidents");
  return <IncidentList {...query} />;
}
export function IncidentList({
  demo = false,
  data,
  error,
}: {
  demo?: boolean;
  data?: Incident[];
  error?: string;
}) {
  const items = data?.filter(
    (x) => !x.resolved_at && !x.archived && (!demo || x.service === "demo"),
  );
  return (
    <section className="panel open-list">
      <div className="row">
        <h3>
          <Activity size={19} />
          Open incidents {items && <span>{items.length}</span>}
        </h3>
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
        <p className="empty">
          <SatelliteDish size={17} />
          No open incidents.
        </p>
      )}
    </section>
  );
}
