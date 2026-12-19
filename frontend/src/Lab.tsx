import { Chamber } from "./console/Instrument";
import { useState } from "react";
import { Activity, Clock3, Power, RotateCcw, Play } from "lucide-react";
import { api, useAction, usePoll, type Stats, type Incident } from "./api";
import { Metrics, Wait, IncidentList } from "./ui";
const options = [
  [
    "errors",
    "Elevated HTTP errors",
    "Return HTTP 500 for a share of requests.",
    Activity,
  ],
  ["latency", "High latency", "Delay product and order responses.", Clock3],
  [
    "outage",
    "Service degradation",
    "Fail health checks and return HTTP 503.",
    Power,
  ],
] as const;
type Fault = {
  mode: string;
  percent: number;
  delay: number;
  enabled: boolean;
  healthy: boolean;
  impact: Stats | null;
};

type Thresholds = {
  latency_threshold: number;
  error_threshold: number;
  burn_threshold: number;
};
function Signal({
  f,
  records,
  checking,
}: {
  f: Fault;
  records?: Incident[];
  checking: number[];
}) {
  const { data: limits } = usePoll<Thresholds>("settings");
  const m = f.impact;
  const active = f.mode !== "normal";
  const demo = records?.filter((i) => i.service === "demo" && !i.archived);
  const open = demo?.filter((i) => !i.resolved_at) ?? [];
  const firstPass = open.filter((i) => i.status === "RECOVERING").length;
  const latency = !!(
    limits &&
    m?.p95 != null &&
    m.p95 > limits.latency_threshold
  );
  const errors = !!(
    limits &&
    m?.error != null &&
    m.error > limits.error_threshold
  );
  const burn = !!(limits && m?.burn != null && m.burn > limits.burn_threshold);
  const breach = errors || latency || burn || !f.healthy;
  const measured =
    limits && m?.success != null && m.p95 != null && m.burn != null && demo;
  const state =
    active || !f.healthy
      ? "fault"
      : open.length
        ? "verify"
        : breach
          ? "fault"
          : !measured
            ? "unknown"
            : "steady";
  // Resolution is affirmative only when the server closes every incident
  // observed at restore. A successful restore request alone proves nothing.
  const confirmed =
    checking.length > 0 &&
    checking.every((id) =>
      demo?.some(
        (i) => i.id === id && i.status === "RESOLVED" && i.resolved_at,
      ),
    );
  const status = active
    ? "Fault active"
    : !f.healthy
      ? "Health check failed"
      : open.length
        ? "Awaiting recovery"
        : breach
          ? "Threshold breached"
          : !measured
            ? "Awaiting telemetry"
            : confirmed
              ? "Recovery verified"
              : "Within thresholds";
  const text = active
    ? open.length
      ? "Incident detection confirmed. Review the evidence below."
      : "Watching for two consecutive violations."
    : open.length
      ? firstPass
        ? open.length === 1
          ? "First healthy check passed. Awaiting confirmation."
          : `First check passed for ${firstPass} of ${open.length} open incidents. Awaiting confirmation.`
        : "Fault injection is off. Waiting for healthy evaluations."
      : breach
        ? "A monitored signal is outside its limit."
        : !measured
          ? "Waiting for measurements, incident status and rule settings."
          : confirmed
            ? "Two healthy evaluations confirmed resolution for every tracked incident."
            : "No open demo incidents. Choose a fault to test the service.";
  return (
    <>
      <div className="panel lab-scene">
        <div className={"field-state " + state}>
          <div className={"signal " + state} aria-live="polite">
            <div className="signal-copy">
              <h3>{status}</h3>
              <p>{text}</p>
            </div>
            <div className="probe-status">
              <small>Health endpoint</small>
              <strong className={f.healthy ? "" : "failed"}>
                <i className="dot" />
                {f.healthy ? "Passing" : "Failing"}
              </strong>
            </div>
          </div>
          <Chamber mode={f.mode} m={m} healthy={f.healthy} condition={state} />
        </div>
      </div>
      {m ? (
        <>
          <div className="row impact">
            <h3>Live impact</h3>
            <small>Last {m.window} · Prometheus</small>
          </div>
          <Metrics
            m={m}
            highError={errors || !!(m.error && active && f.mode === "errors")}
            highLatency={latency}
          />
        </>
      ) : (
        <Wait error="No recent Prometheus samples" />
      )}
      {!active && !!open.length && (
        <div className="verification">
          <strong>Recovery checks</strong>
          {open.map((i) => (
            <div className="row" key={i.id}>
              <span>{i.rule}</span>
              <span
                className="checks"
                aria-label={
                  i.status === "RECOVERING"
                    ? "One healthy check"
                    : "Awaiting healthy checks"
                }
              >
                <i className={i.status === "RECOVERING" ? "pass" : ""} />
                <i />
              </span>
            </div>
          ))}
          <p>Two consecutive healthy evaluations confirm recovery.</p>
        </div>
      )}
    </>
  );
}
export default function Lab() {
  const [mode, select] = useState("errors");
  const [percent, rate] = useState(25);
  const [delay, latency] = useState(1000);
  const { data: f, error, refresh } = usePoll<Fault>("lab/status");
  const records = usePoll<Incident[]>("incidents");
  const action = useAction();
  const [checking, mark] = useState<number[]>([]);
  const active = f && f.mode !== "normal";
  const run = (restore: boolean) =>
    action.run(async () => {
      await api(
        restore ? "lab/restore" : "lab/start",
        "POST",
        restore ? undefined : { mode, percent, delay },
      );
      mark(
        restore
          ? (records.data
              ?.filter(
                (i) => i.service === "demo" && !i.archived && !i.resolved_at,
              )
              .map((i) => i.id) ?? [])
          : [],
      );
      refresh();
      records.refresh();
    });
  return (
    <div className="wrap page lab">
      <div className="eyebrow">Commerce API</div>
      <div className="row title">
        <h2>
          Reliability <em>Lab</em>
        </h2>
        <span className="tag">Local simulation</span>
      </div>
      <p>
        Introduce one fault at a time. Only the local demo service receives test
        traffic.
      </p>
      {!f ? (
        <Wait error={error} />
      ) : (
        <>
          <div className="lab-grid">
            <div
              className={"panel scenario-panel" + (active ? " running" : "")}
            >
              <h3>
                <Activity size={20} /> Fault injection
              </h3>
              <div className="scenarios">
                {options.map(([id, title, copy, Icon]) => (
                  <button
                    key={id}
                    aria-pressed={(active ? f.mode : mode) === id}
                    disabled={active || !f.enabled || action.busy}
                    onClick={() => select(id)}
                  >
                    <Icon size={21} />
                    <span>
                      <strong>{title}</strong>
                      <span>{copy}</span>
                    </span>
                    <i />
                  </button>
                ))}
              </div>
              <div className="controls">
                {active ? (
                  <strong className="bad">
                    Running · {options.find((o) => o[0] === f.mode)?.[1]}{" "}
                    {f.mode === "errors"
                      ? f.percent + "%"
                      : f.mode === "latency"
                        ? f.delay + " ms"
                        : ""}
                  </strong>
                ) : (
                  <div className="flex gap-4 items-center flex-wrap">
                    <strong>
                      {!f.enabled
                        ? "Lab disabled"
                        : mode === "errors"
                          ? "Failure rate"
                          : mode === "latency"
                            ? "Added latency"
                            : "All requests affected"}
                    </strong>
                    {mode !== "outage" && (
                      <div className="switch">
                        {(mode === "errors"
                          ? [10, 25, 50]
                          : [500, 1000, 2000]
                        ).map((v) => (
                          <button
                            key={v}
                            aria-pressed={
                              (mode === "errors" ? percent : delay) === v
                            }
                            onClick={() =>
                              mode === "errors" ? rate(v) : latency(v)
                            }
                          >
                            {v}
                            {mode === "errors" ? "%" : " ms"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <button
                  className={active ? "btn restore" : "btn primary"}
                  disabled={action.busy || !f.enabled}
                  onClick={() => run(!!active)}
                >
                  {active ? (
                    <>
                      <RotateCcw size={16} /> Restore normal operation
                    </>
                  ) : (
                    <>
                      <Play size={16} /> Start simulation
                    </>
                  )}
                </button>
              </div>
              {action.error && <Wait error={action.error} />}
            </div>
            <div className="lab-data">
              <Signal f={f} records={records.data} checking={checking} />
            </div>
          </div>
        </>
      )}
      <IncidentList demo {...records} />
    </div>
  );
}
