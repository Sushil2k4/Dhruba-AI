import { useState } from "react";
import { ArrowUpRight, Pause, Play, Trash2, Plus, Globe2 } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import {
  api,
  usePoll,
  useAction,
  clock,
  fmt,
  date,
  targets,
  type Stats,
  type Site,
} from "./api";
import { Health, Metrics, Tile, Wait, OpenIncidents } from "./ui";

function Chart({ span, slo }: { span: string; slo: number }) {
  const { data, error } = usePoll<{
    points: { time: number; success: number | null }[];
    period: number;
  }>("metrics/history?window=" + span);
  const samples = data?.points.filter((p) => p.success != null) || [];
  const floor = Math.max(
    0,
    Math.floor(Math.min(slo, ...samples.map((p) => p.success!)) - 0.1),
  );
  return (
    <section className="panel chart">
      <div className="row">
        <h3>Request reliability</h3>
        <div className="legend">
          <span>━ Success{data && " · " + data.period + "s"}</span> &nbsp;{" "}
          <span>┄ SLO {slo}%</span>
        </div>
      </div>
      {!data ? (
        <Wait error={error} />
      ) : !samples.length ? (
        <p>Insufficient data</p>
      ) : (
        <ResponsiveContainer width="100%" height={276}>
          <AreaChart
            data={data.points}
            margin={{ top: 18, right: 34, bottom: 5, left: 0 }}
          >
            <defs>
              <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#009888" stopOpacity=".19" />
                <stop offset="1" stopColor="#009888" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 5"
              stroke="#dde4e1"
            />
            <XAxis
              dataKey="time"
              minTickGap={42}
              tickFormatter={clock}
              tickLine={false}
              axisLine={false}
              tickMargin={12}
            />
            <YAxis
              domain={[floor, 100]}
              tickFormatter={(x) => x + "%"}
              axisLine={false}
              tickLine={false}
              width={66}
            />
            <Tooltip
              labelFormatter={(x) => clock(Number(x))}
              formatter={(v) => [fmt(Number(v), "%", 3), "Success"]}
            />
            <Area
              dataKey="success"
              type="linear"
              stroke="#00796e"
              strokeWidth={2.5}
              fill="url(#shade)"
              isAnimationActive={false}
              dot={samples.length === 1}
            />
            <ReferenceLine
              y={slo}
              stroke="#b26813"
              strokeWidth={1.5}
              strokeDasharray="6 5"
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
function Websites({ span }: { span: string }) {
  const { data, error, refresh } = usePoll<Site[]>("sites?window=" + span);
  const [form, show] = useState(false);
  const action = useAction();
  function update(path: string, method: string, body?: unknown) {
    action.run(async () => {
      await api(path, method, body);
      refresh();
      if (method === "POST") show(false);
    });
  }
  return (
    <section className="panel">
      <div className="row">
        <h3 className="flex items-center gap-2">
          <Globe2 size={20} /> External websites
        </h3>
        <button
          disabled={action.busy}
          onClick={() => {
            action.clear();
            show(!form);
          }}
          className="btn"
        >
          {form ? (
            "Cancel"
          ) : (
            <>
              <Plus size={16} /> Add website
            </>
          )}
        </button>
      </div>
      <p>
        HTTP probe availability · {span}. Each completed check counts once,
        separately from Commerce API requests.
      </p>
      {form && (
        <form
          className="flex items-end gap-3 flex-wrap my-5"
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            update("sites", "POST", {
              ...values,
              slo: Number(values.slo),
              interval: Number(values.interval),
            });
          }}
        >
          <label>
            Name
            <input
              name="name"
              required
              maxLength={60}
              placeholder="My website"
            />
          </label>
          <label className="grow">
            Public URL
            <input
              type="url"
              required
              maxLength={2048}
              name="url"
              placeholder="https://example.com"
            />
          </label>
          <label>
            Interval (seconds)
            <input
              type="number"
              min="15"
              max="3600"
              defaultValue={30}
              required
              name="interval"
            />
          </label>
          <label>
            SLO
            <select name="slo" defaultValue="99.9">
              {targets.map((v) => (
                <option value={v} key={v}>
                  {v}%
                </option>
              ))}
            </select>
          </label>
          <button disabled={action.busy} className="btn primary">
            Start monitoring
          </button>
        </form>
      )}
      {action.error && <Wait error={action.error} />}
      {!data ? (
        <Wait error={error} />
      ) : (
        data.map((s) => (
          <div className="row item" key={s.id}>
            <div className="site">
              <strong>{s.name}</strong>
              <small>{s.url}</small>
            </div>
            <div>
              <strong
                className={!s.paused && s.checked_at && !s.ok ? "bad" : ""}
              >
                {s.paused ? "Paused" : s.detail || "Waiting for probe"}
              </strong>
              <small>
                {fmt(s.duration, " ms", 0)} · every {s.interval}s
              </small>
            </div>
            <div>
              <strong>
                {fmt(s.success, "%")} / {s.slo}%
              </strong>
              <small>
                {s.objective} · {s.total} probes
              </small>
            </div>
            <div>
              <small>Last probe</small>
              <span className="mono">{date(s.checked_at)}</span>
            </div>
            <div className="flex gap-2">
              <button
                className="btn"
                disabled={action.busy}
                onClick={() =>
                  update("sites/" + s.id, "PATCH", { paused: !s.paused })
                }
              >
                {s.paused ? (
                  <>
                    <Play size={14} />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause size={14} />
                    Pause
                  </>
                )}
              </button>
              <button
                className="btn bad"
                aria-label={"Remove " + s.name}
                disabled={action.busy}
                onClick={() =>
                  confirm(
                    "Remove " +
                      s.name +
                      " and its probe samples? Incident records will be retained.",
                  ) && update("sites/" + s.id, "DELETE")
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))
      )}
    </section>
  );
}
export default function Dashboard() {
  const [span, select] = useState("5m");
  const {
    data: m,
    error,
    refresh,
  } = usePoll<Stats>("metrics/overview?window=" + span);
  const action = useAction();
  return (
    <div className="wrap page">
      <div className="eyebrow">
        Internal service &nbsp; / &nbsp; Commerce API{" "}
        {m && <Health ok={m.healthy} />}
      </div>
      <div className="row title">
        <h2>Reliability dashboard</h2>
        <div className="flex gap-3 flex-wrap">
          <div className="switch">
            {["5m", "15m", "1h"].map((v) => (
              <button
                key={v}
                aria-pressed={v === span}
                onClick={() => select(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <a
            href="http://localhost:3000/d/dhruba"
            className="btn"
            target="_blank"
            rel="noreferrer"
          >
            Grafana <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
      {action.error && <Wait error={action.error} />}
      {!m ? (
        <Wait error={error} />
      ) : (
        <>
          <div className="row mb-4">
            <small>
              Refreshed · {date(m.refreshed)} &nbsp; / &nbsp; Scrape{" "}
              {clock(m.scrape)} &nbsp; / &nbsp; Last {span}
            </small>
            <label className="inline">
              Success SLO{" "}
              <select
                value={m.slo}
                disabled={action.busy}
                onChange={(e) =>
                  action.run(async () => {
                    await api("settings", "PATCH", {
                      slo: Number(e.target.value),
                    });
                    refresh();
                  })
                }
              >
                {targets.map((t) => (
                  <option key={t} value={t}>
                    {t}%
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Metrics m={m} />
          <div className="visuals">
            <Chart span={span} slo={m.slo} />
            <aside>
              <small>Error budget remaining · {span}</small>
              <b>{fmt(m.remaining, "%", 1)}</b>
              <div className="meter">
                <div style={{ width: Math.max(0, m.remaining ?? 0) + "%" }} />
              </div>
              <small>
                {m.remaining == null
                  ? "Insufficient data"
                  : m.remaining < 0
                    ? "Budget exceeded"
                    : fmt(m.consumed, "% consumed")}
              </small>
              <Tile title={"Burn rate · " + span} value={fmt(m.burn, "×")} />
              <Tile title="MTTR · all resolved" value={fmt(m.mttr, " s", 1)} />
            </aside>
          </div>
        </>
      )}
      <OpenIncidents />
      <Websites span={span} />
    </div>
  );
}
