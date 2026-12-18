import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Download, Sparkles } from "lucide-react";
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

function Evidence({ id }: { id: number }) {
  const { data: i, error, refresh } = usePoll<Detail>("incidents/" + id);
  const action = useAction();
  if (!i) return <Wait error={error} />;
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
      const text = await api<string>("incidents/" + id + "/postmortem", "POST");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
      a.download = code(id) + ".md";
      a.click();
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
        <span className="mono">
          {i.archived ? "Monitor removed" : i.status}
        </span>
      </div>
      <div className="tiles">
        <Tile
          title={i.metric + " at detection · " + e.window}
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
          <h3>Detection evidence</h3>
          <p>
            {local ? "Request success" : "Probe availability"}{" "}
            {fmt(e.success, "%")} · SLO {e.slo}%{" "}
            {local && " · P95 " + fmt(e.p95, " ms")}
          </p>
          <h4>{local ? "Recent application logs" : "Probe results"}</h4>
          <div className="logs">
            {e.logs?.length
              ? e.logs.map((l, k) => (
                  <div
                    key={k}
                    className={
                      l.error || Number(l.status) >= 500 ? "failure" : ""
                    }
                  >
                    {date(Number(l.timestamp))} {l.route} {l.status || l.detail}{" "}
                    {l.duration_ms ?? l.duration} ms {l.error}
                  </div>
                ))
              : "No logs available at detection."}
          </div>
        </section>
        <section className="panel">
          <h3>Incident timeline</h3>
          {i.events.map((event, k) => (
            <div className="event" key={k}>
              <strong>{event.kind}</strong>
              <small>{date(event.timestamp)}</small>
              <p>{event.description}</p>
            </div>
          ))}
        </section>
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
        {action.busy && <Wait />}
        {action.error && <Wait error={action.error} />}
        {i.analysis ? (
          <>
            <small>Saved analysis · {i.model}</small>
            {Object.entries(i.analysis).map(([label, content]) => (
              <div key={label}>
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
              </div>
            ))}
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
function History() {
  const { data, error } = usePoll<Incident[]>("incidents");
  return (
    <>
      <div className="eyebrow">
        Service history &nbsp; / &nbsp; All monitors
      </div>
      <div className="row title">
        <h2>Incidents</h2>
        <Link className="btn" to="/lab">
          Reliability Lab →
        </Link>
      </div>
      {!data ? (
        <Wait error={error} />
      ) : !data.length ? (
        <div className="panel">
          <h3>No incidents detected</h3>
          <p>Two consecutive violations will create an incident here.</p>
        </div>
      ) : (
        <div className="panel history">
          {data.map((i) => (
            <Link className="record" key={i.id} to={"?id=" + i.id}>
              <div>
                <span className="mono">{code(i.id)}</span>
                <strong>{i.rule}</strong>
                <small>
                  {i.service_name} · {i.severity}
                </small>
              </div>
              <span
                className={"mono " + (i.resolved_at || i.archived ? "" : "bad")}
              >
                {i.archived ? "Archived" : i.status}
              </span>
              <div>
                <small>Detected</small>
                <span>{date(i.detected_at)}</span>
              </div>
              <div>
                <small>Resolved</small>
                <span>{date(i.resolved_at)}</span>
              </div>
              <div>
                <small>Recovery</small>
                <span>{fmt(i.recovery_duration, " s", 1)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
export default function Incidents() {
  const [params] = useSearchParams();
  const id = Number(params.get("id"));
  return (
    <div className="wrap page">
      {id ? <Evidence key={id} id={id} /> : <History />}
    </div>
  );
}
