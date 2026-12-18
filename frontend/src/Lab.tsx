import { useState } from "react";
import { Activity, Clock3, Power, RotateCcw, Play } from "lucide-react";
import { api, useAction, usePoll, type Stats } from "./api";
import { Health, Metrics, Wait, OpenIncidents } from "./ui";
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
export default function Lab() {
  const [mode, select] = useState("errors");
  const [percent, rate] = useState(25);
  const [delay, latency] = useState(1000);
  const { data: f, error, refresh } = usePoll<Fault>("lab/status");
  const action = useAction();
  const active = f && f.mode !== "normal";
  const run = (restore: boolean) =>
    action.run(async () => {
      await api(
        restore ? "lab/restore" : "lab/start",
        "POST",
        restore ? undefined : { mode, percent, delay },
      );
      refresh();
    });
  return (
    <div className="wrap page">
      <div className="eyebrow">
        Local simulation &nbsp; / &nbsp; Commerce API
      </div>
      <div className="row title">
        <h2>Reliability Lab</h2>
        {f && <Health ok={f.healthy} />}
      </div>
      <p>
        Introduce one fault at a time. Only the local demo service receives test
        traffic.
      </p>
      {!f ? (
        <Wait error={error} />
      ) : (
        <>
          <div className="scenarios">
            {options.map(([id, title, copy, Icon]) => (
              <button
                key={id}
                aria-pressed={(active ? f.mode : mode) === id}
                disabled={active || !f.enabled || action.busy}
                onClick={() => select(id)}
              >
                <Icon size={26} />
                <h3>{title}</h3>
                <p>{copy}</p>
              </button>
            ))}
          </div>
          <div className="row panel controls">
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
                  {f.enabled ? "Normal operation" : "Lab disabled"}
                </strong>
                {mode !== "outage" && (
                  <div className="switch">
                    {(mode === "errors" ? [10, 25, 50] : [500, 1000, 2000]).map(
                      (v) => (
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
                      ),
                    )}
                  </div>
                )}
              </div>
            )}
            <button
              className="btn primary"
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
          {f.impact ? (
            <>
              <h3 className="mb-4">Live impact · last {f.impact.window}</h3>
              <Metrics m={f.impact} />
            </>
          ) : (
            <Wait error="No recent Prometheus samples" />
          )}
          <p className="mt-5">
            Two consecutive violations open an incident. After restoration,
            allow the evaluation window to clear and two healthy checks to
            confirm recovery.
          </p>
        </>
      )}
      <OpenIncidents demo />
    </div>
  );
}
