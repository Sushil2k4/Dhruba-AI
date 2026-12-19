import IncidentTrace from "./console/IncidentTrace";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Sparkles,
  Search,
  ChevronRight,
  Check,
  ShieldCheck,
  FlaskConical,
  History as HistoryIcon,
  Radar,
} from "lucide-react";
import {
  api,
  code,
  date,
  fmt,
  useAction,
  usePoll,
  type Incident,
  type Detail,
} from "./api";
import { Wait, Tile } from "./ui";

function Badge({ i }: { i: Incident }) {
  return (
    <span
      className={"status " + (i.archived ? "archived" : i.status.toLowerCase())}
    >
      <i className="dot" />
      {i.archived ? "Archived" : i.status}
    </span>
  );
}
function Timeline({ events }: { events: Detail["events"] }) {
  const [expanded, toggle] = useState<number | null>(null);
  return (
    <section className="panel timeline">
      <h3>
        <HistoryIcon size={19} />
        Incident timeline
      </h3>
      {events.map((event, k) => {
        const visible = (expanded ?? events.length - 1) === k;
        return (
          <div className={"event " + event.kind.toLowerCase()} key={k}>
            <button
              aria-expanded={visible}
              onClick={() => toggle(visible ? -1 : k)}
            >
              <span>
                <strong>{event.kind}</strong>
                <small>{date(event.timestamp)}</small>
              </span>
              <ChevronRight size={16} />
            </button>
            {visible && <p>{event.description}</p>}
          </div>
        );
      })}
    </section>
  );
}
function Evidence({ id }: { id: number }) {
  const { data: i, error, refresh } = usePoll<Detail>("incidents/" + id);
  const action = useAction();
  const [downloaded, done] = useState(false);
  const [exporting, startExport] = useState(false);
  if (!i)
    return (
      <>
        <Link className="textlink" to="/incidents">
          ← Incident history
        </Link>
        <Wait error={error} />
      </>
    );
  const e = i.evidence;
  const local = i.service === "demo";
  const unit =
    i.metric === "error"
      ? "%"
      : i.metric === "p95"
        ? " ms"
        : i.metric === "burn"
          ? "×"
          : "";
  const download = () =>
    action.run(async () => {
      startExport(true);
      done(false);
      const text = await api<string>("incidents/" + id + "/postmortem", "POST");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
      a.download = code(id) + ".md";
      a.click();
      done(true);
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      refresh();
    });
  return (
    <>
      <Link
        className="textlink inline-flex items-center gap-2 mb-6"
        to="/incidents"
      >
        <ArrowLeft size={16} /> Incident history
      </Link>
      <div className="eyebrow">
        {code(id)} / {i.service_name} / {i.severity}
      </div>
      <div className="row title">
        <h2>{i.rule}</h2>
        <Badge i={i} />
      </div>
      <div className="tiles">
        <Tile
          title={
            i.metric[0].toUpperCase() +
            i.metric.slice(1) +
            " at detection · " +
            e.window
          }
          value={fmt(i.triggering_value, unit)}
          sub={"Threshold > " + i.threshold + unit}
        />
        <Tile
          title={
            i.metric === "burn"
              ? "Latest burn · " + e.window
              : "Latest observation"
          }
          value={fmt(i.latest, unit)}
          sub={date(i.updated_at)}
        />
        <Tile
          title="Recovery duration"
          value={fmt(i.recovery_duration, " s", 1)}
          sub={i.resolved_at ? date(i.resolved_at) : "No verified recovery"}
        />
        <Tile
          title={"Burn rate · " + e.window}
          value={fmt(e.burn, "×")}
          sub={fmt(e.consumed, "% budget used")}
        />
      </div>
      <div className="details">
        <section className="panel">
          <h3 className="flex items-center gap-2">
            <ShieldCheck size={20} /> Detection evidence
          </h3>
          <p>
            {local ? "Request success" : "Probe availability"}{" "}
            {fmt(e.success, "%")} · SLO {e.slo}%{" "}
            {local && " · P95 " + fmt(e.p95, " ms")}
          </p>
          <h4>{local ? "Recent application logs" : "Probe results"}</h4>
          <div className="logs" tabIndex={0} aria-label="Recorded observations">
            {e.logs?.length
              ? e.logs.map((l, k) => (
                  <div
                    key={k}
                    className={
                      l.error || Number(l.status) >= 500 ? "failure" : ""
                    }
                  >
                    <time>{date(Number(l.timestamp))}</time>
                    <span>{l.route}</span>
                    <b>{l.status || l.detail}</b>
                    <span>{l.duration_ms ?? l.duration} ms</span>
                    {l.error && (
                      <details>
                        <summary>Failure details</summary>
                        {l.error}
                      </details>
                    )}
                  </div>
                ))
              : "No logs available at detection."}
          </div>
        </section>
        <Timeline events={i.events} />
      </div>
      <section className="panel ai">
        <div className="row">
          <h3 className="flex gap-2 items-center">
            <Sparkles size={19} /> Gemini interpretation
          </h3>
          <div className="flex gap-3 flex-wrap">
            {!i.analysis && (
              <button
                disabled={action.busy}
                className="btn primary"
                onClick={() =>
                  action.run(async () => {
                    startExport(false);
                    await api("incidents/" + id + "/analyze", "POST");
                    refresh();
                  })
                }
              >
                Analyze with AI
              </button>
            )}
            {!!i.resolved_at && (
              <button className="btn" disabled={action.busy} onClick={download}>
                <Download size={16} /> AI postmortem (.md)
              </button>
            )}
          </div>
        </div>
        <p>
          AI-generated hypotheses require verification against the recorded
          evidence.
        </p>
        {action.busy && (
          <div className="loading" role="status">
            {exporting
              ? "Preparing Markdown postmortem…"
              : "Reviewing the detection evidence…"}
          </div>
        )}
        {downloaded && (
          <p role="status" className="flex gap-2 items-center">
            <Check size={16} /> Download started · {code(id)}.md
          </p>
        )}
        {action.error && <Wait error={action.error} />}
        {i.analysis ? (
          <>
            <small>Saved analysis · {i.model}</small>
            <div className="insights">
              {Object.entries(i.analysis).map(([label, content]) => (
                <article key={label}>
                  <h4>{label.replaceAll("_", " ")}</h4>
                  {typeof content === "string" ? (
                    <p>{content}</p>
                  ) : (
                    <ul>
                      {content.map((x, k) => (
                        <li key={k}>{x}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </>
        ) : (
          <p>
            AI analysis sends selected detection metrics and log entries to
            Gemini. Monitoring verifies recovery independently.
          </p>
        )}
      </section>
    </>
  );
}
function Timestamp({ value }: { value: Incident["resolved_at"] }) {
  if (!value) return <>—</>;
  const instant = new Date(value * 1000);
  return (
    <time className="timestamp" dateTime={instant.toISOString()}>
      {instant.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}
      <span>{instant.toLocaleTimeString("en-GB")}</span>
    </time>
  );
}
const emptyFilters = { q: "", status: "", severity: "" };
type Filters = typeof emptyFilters;

function History({
  filters,
  set,
}: {
  filters: Filters;
  set: (next: Filters) => void;
}) {
  const { data, error } = usePoll<Incident[]>("incidents");
  const { q, status, severity } = filters;
  function filter(key: keyof Filters, value: string) {
    set({ ...filters, [key]: value });
  }
  const rows = data?.filter(
    (i) =>
      (!severity || severity === i.severity) &&
      (!status ||
        (status === "open"
          ? !i.resolved_at && !i.archived
          : status === (i.archived ? "ARCHIVED" : i.status))) &&
      [code(i.id), i.rule, i.service_name, i.metric]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <div className="history-head">
        <div>
          <div className="eyebrow">Investigation</div>
          <div className="row title">
            <h2>Incidents</h2>
            <Link className="btn" to="/lab">
              <FlaskConical size={16} />
              Reliability Lab
            </Link>
          </div>
          {data && (
            <div className="counts">
              <span>
                <b>
                  {data.filter((i) => !i.resolved_at && !i.archived).length}
                </b>
                Open
              </span>
              <span>
                <b>{data.filter((i) => i.resolved_at && !i.archived).length}</b>
                Resolved
              </span>
              <span>
                <b>{data.filter((i) => i.archived).length}</b>Archived
              </span>
            </div>
          )}
        </div>
        {data && <IncidentTrace records={data} />}
      </div>
      {!rows || !data ? (
        <Wait error={error} />
      ) : !data.length ? (
        <div className="panel no-records">
          <Radar size={37} />
          <h3>No incidents detected</h3>
          <p>Two consecutive violations will create an incident here.</p>
        </div>
      ) : (
        <section className="panel history">
          <div className="filters">
            <label className="find">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search incidents"
                placeholder="Search ID, service or rule"
                value={q}
                onChange={(e) => filter("q", e.target.value)}
              />
            </label>
            <select
              aria-label="Incident status"
              value={status}
              onChange={(e) => filter("status", e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="open">All open</option>
              {[
                "ACTIVE",
                "INVESTIGATING",
                "RECOVERING",
                "RESOLVED",
                "ARCHIVED",
              ].map((x) => (
                <option key={x} value={x}>
                  {x[0] + x.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
            <select
              aria-label="Severity"
              value={severity}
              onChange={(e) => filter("severity", e.target.value)}
            >
              <option value="">All severities</option>
              <option>Critical</option>
              <option>Warning</option>
            </select>
            <small aria-live="polite">
              {rows.length} of {data.length}
            </small>
          </div>
          {!rows.length ? (
            <div className="no-results">
              <Search size={19} />
              No matching incidents.{" "}
              <button className="textlink" onClick={() => set(emptyFilters)}>
                Clear filters
              </button>
            </div>
          ) : (
            <div role="table" aria-label="Incident history">
              <div className="columns" role="row">
                {[
                  "Incident",
                  "Severity",
                  "Status",
                  "Detected",
                  "Resolved",
                  "Recovery",
                ].map((h) => (
                  <span key={h} role="columnheader">
                    {h}
                  </span>
                ))}
              </div>
              {rows.map((i) => (
                <div role="row" className="record-row" key={i.id}>
                  <div role="cell">
                    <Link className="record" to={"?id=" + i.id}>
                      <small>
                        {code(i.id)} · {i.service_name}
                      </small>
                      <strong>{i.rule}</strong>
                    </Link>
                  </div>
                  <div
                    role="cell"
                    className={"severity " + i.severity.toLowerCase()}
                  >
                    <button
                      aria-label={"Filter by " + i.severity}
                      aria-pressed={severity === i.severity}
                      onClick={() =>
                        filter(
                          "severity",
                          severity === i.severity ? "" : i.severity,
                        )
                      }
                    >
                      <i />
                      {i.severity}
                    </button>
                  </div>
                  <div role="cell">
                    <button
                      className="filter-by"
                      aria-label={
                        "Filter by " + (i.archived ? "Archived" : i.status)
                      }
                      aria-pressed={
                        status === (i.archived ? "ARCHIVED" : i.status)
                      }
                      onClick={() =>
                        filter(
                          "status",
                          status === (i.archived ? "ARCHIVED" : i.status)
                            ? ""
                            : i.archived
                              ? "ARCHIVED"
                              : i.status,
                        )
                      }
                    >
                      <Badge i={i} />
                    </button>
                  </div>
                  <div role="cell">
                    <small>Detected</small>
                    <Timestamp value={i.detected_at} />
                  </div>
                  <div role="cell">
                    <small>Resolved</small>
                    <Timestamp value={i.resolved_at} />
                  </div>
                  <div role="cell">
                    <small>Recovery</small>
                    {fmt(i.recovery_duration, " s", 1)}
                    <ChevronRight size={17} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
export default function Incidents() {
  // Keep filters while investigating a record without navigating on each keystroke.
  const [filters, setFilters] = useState(emptyFilters);
  const [params] = useSearchParams();
  const id = Number(params.get("id"));
  return (
    <div
      key={id}
      className={"wrap page " + (id ? "investigation" : "incidents")}
    >
      {id ? (
        <Evidence key={id} id={id} />
      ) : (
        <History filters={filters} set={setFilters} />
      )}
    </div>
  );
}
