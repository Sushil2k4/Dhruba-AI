import { ServiceOrbit } from "./console/Instrument";
import { useReducedMotion } from "framer-motion";
import { useState } from "react";
import {
  ArrowUpRight,
  Pause,
  Play,
  Trash2,
  Plus,
  Globe2,
  TimerReset,
  Flame,
  ChartSpline,
  Radio,
} from "lucide-react";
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
  const reduce = useReducedMotion();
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
        <h3>
          <ChartSpline size={21} />
          Request reliability
        </h3>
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
        <ResponsiveContainer width="100%" height={262}>
          <AreaChart
            data={data.points}
            margin={{ top: 18, right: 34, bottom: 5, left: 0 }}
          >
            <defs>
              <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#6cebd4" stopOpacity=".19" />
                <stop offset="1" stopColor="#6cebd4" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 5"
              stroke="#b3fafa20"
            />
            <XAxis
              tick={{ fill: "#9aafb6" }}
              dataKey="time"
              minTickGap={42}
              tickFormatter={clock}
              tickLine={false}
              axisLine={false}
              tickMargin={12}
            />
            <YAxis
              tick={{ fill: "#9aafb6" }}
              domain={[floor, 100]}
              tickFormatter={(x) => fmt(x, "%", 2)}
              axisLine={false}
              tickLine={false}
              width={66}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 10,
                backgroundColor: "#0b2028",
                color: "#dcecea",
                boxShadow: "0 6px 20px #00242514",
                border: "1px solid #31535c",
              }}
              cursor={{ stroke: "#426d71", strokeDasharray: "4 3" }}
              labelFormatter={(x) => clock(Number(x))}
              formatter={(v) => [fmt(Number(v), "%", 3), "Success"]}
            />
            <Area
              dataKey="success"
              type="linear"
              stroke="#74ebd0"
              strokeWidth={2.5}
              fill="url(#shade)"
              isAnimationActive={!reduce}
              animationBegin={0}
              animationDuration={380}
              animationEasing="ease-out"
              activeDot={{
                r: 5,
                strokeWidth: 2,
                stroke: "#fff",
                fill: "#4cdcc4",
              }}
              dot={samples.length === 1}
            />
            <ReferenceLine
              y={slo}
              stroke="#eebb76"
              strokeWidth={1.5}
              strokeDasharray="6 5"
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}

function Allowance({ m }: { m: Stats }) {
  const exceeded = m.remaining != null && m.remaining < 0;
  const remaining = Math.max(0, Math.min(100, m.remaining ?? 0));
  return (
    <aside className={"budget" + (exceeded ? " breached" : "")}>
      <small>Error budget remaining · {m.window}</small>
      <div className="dial">
        <svg viewBox="0 0 222 120" aria-hidden="true">
          <defs>
            <path
              id="gauge"
              d="M 9 111 A 102 102 0 0 1 213 111"
              pathLength="100"
            />
          </defs>
          <use href="#gauge" stroke="#ffffff24" />
          <use
            href="#gauge"
            className="allowance"
            strokeDasharray={remaining + " 100"}
          />
          <use href="#gauge" stroke="#0b232b" strokeDasharray=".35 1.65" />
          {m.remaining != null && (
            <circle
              className="gauge-point"
              cx="9"
              cy="111"
              r="4.4"
              style={{ transform: "rotate(" + remaining * 1.8 + "deg)" }}
            />
          )}
        </svg>
        <b>{fmt(m.remaining, "%", 1)}</b>
      </div>
      <small>
        {m.remaining == null
          ? "Insufficient data"
          : (exceeded ? "Budget exceeded · " : "") +
            fmt(m.consumed, "% consumed")}
      </small>
      <div className="budget-pair">
        <Tile icon={Flame} title="Burn rate" value={fmt(m.burn, "×")} />
        <Tile
          icon={TimerReset}
          title="MTTR"
          value={fmt(m.mttr, " s", 1)}
          sub="All resolved"
        />
      </div>
    </aside>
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
    <section className="panel websites">
      <div className="row">
        <h3 className="flex items-center gap-2">
          <Globe2 size={20} /> External websites
        </h3>
        <button
          disabled={action.busy}
          aria-expanded={form}
          onClick={() => {
            action.clear();
            show(!form);
          }}
          className={form ? "btn" : "btn primary"}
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
          className="site-form flex items-end gap-3 flex-wrap my-5"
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
      ) : !data.length && !form ? (
        <div className="website-empty">
          <Globe2 size={24} />
          <div>
            <strong>No websites monitored</strong>
            <p>Add a public URL to track availability and response time.</p>
          </div>
        </div>
      ) : (
        data.map((s) => (
          <div className="row item monitor" key={s.id}>
            <div className="site">
              <strong>
                <Globe2 size={16} />
                {s.name}
              </strong>
              <small>{s.url}</small>
            </div>
            <div>
              <strong
                className={
                  "probe " +
                  (s.paused || !s.checked_at ? "" : s.ok ? "good" : "bad")
                }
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
                {s.objective} · {s.total} {s.total === 1 ? "probe" : "probes"}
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
    <div className="wrap page dashboard">
      <div className="command">
        <div className="command-copy">
          <div className="eyebrow">
            Commerce API {m && <Health ok={m.healthy} />}
          </div>
          <div className="row title">
            <h2>
              Mission <em>Control</em>
            </h2>
          </div>
          {m && (
            <small className="sampling">
              <Radio size={15} /> Refreshed · {date(m.refreshed)}{" "}
              <span>Scrape · {clock(m.scrape)}</span>
            </small>
          )}
          <div className="tools">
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
              {m && (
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
              )}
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
        </div>
        {m && <ServiceOrbit m={m} />}
      </div>
      {action.error && <Wait error={action.error} />}
      {!m ? (
        <Wait error={error} />
      ) : (
        <>
          <Metrics m={m} />
          <div className="visuals">
            <Chart span={span} slo={m.slo} />
            <Allowance m={m} />
          </div>
        </>
      )}
      <OpenIncidents />
      <Websites span={span} />
    </div>
  );
}
