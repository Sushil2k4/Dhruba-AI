import { useState } from "react";
import { Link } from "react-router-dom";
import { code, fmt, type Incident } from "../api";

// One plotted marker per resolved incident, ordered by detection time.
// The fine contours repeat that same profile and carry no extra data series.
export default function IncidentTrace({ records }: { records: Incident[] }) {
  const [hover, point] = useState<number | null>(null);
  const samples = records
    .filter((i) => i.resolved_at && i.recovery_duration != null)
    .sort((a, b) => b.detected_at - a.detected_at)
    .slice(0, 24)
    .reverse();
  if (!samples.length) return null;
  const high = Math.max(...samples.map((i) => i.recovery_duration!)) || 1;
  const pos = samples.map((i, k) => [
    samples.length === 1 ? 50 : 3 + (k / (samples.length - 1)) * 94,
    62 - (i.recovery_duration! / high) * 52,
  ]);
  // The rear edge is the data. Extrude it towards the viewer in screen
  // space so the entire profile stays visible without inventing samples.
  const ridge = (z: number) =>
    pos
      .map(([x, y]) => x + (x - 50) * z * 0.045 + "," + (y + z * 37))
      .join(" ");

  const selected =
    samples.find((i) => i.id === hover) ?? samples[samples.length - 1];
  return (
    <div className="trace" onMouseLeave={() => point(null)}>
      <div className="row">
        <small>Recovery time · latest {samples.length} resolved</small>
        <span>
          {code(selected.id)} · {fmt(selected.recovery_duration, " s", 1)}
        </span>
      </div>
      <div
        className="plot"
        role="group"
        aria-label="Resolved incidents, oldest to newest"
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="strata">
              <stop stopColor="#9bb7bb" />
              <stop offset=".28" stopColor="#edeee5" />
              <stop offset=".52" stopColor="#f47142" />
              <stop offset=".9" stopColor="#fab38e" />
              <stop offset="1" stopColor="#f96a37" />
            </linearGradient>
          </defs>
          {Array.from({ length: 37 }, (_, n) => (
            <polyline
              key={n}
              points={ridge(n / 36)}
              opacity={n === 0 ? 1 : 0.63 * (1 - n / 38)}
              fill="none"
              stroke="url(#strata)"
              strokeWidth={n === 0 ? 2 : 1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <line
            x1={pos[samples.indexOf(selected)][0]}
            x2={pos[samples.indexOf(selected)][0]}
            y1={pos[samples.indexOf(selected)][1]}
            y2="100"
            stroke="#f0f0e3"
            strokeDasharray="2 3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {samples.map((i, k) => (
          <Link
            key={i.id}
            className={
              i.severity.toLowerCase() + (i === selected ? " selected" : "")
            }
            aria-label={
              code(i.id) +
              " " +
              i.rule +
              " · " +
              fmt(i.recovery_duration, " seconds", 1)
            }
            to={"?id=" + i.id}
            onFocus={() => point(i.id)}
            onBlur={() => point(null)}
            onMouseEnter={() => point(i.id)}
            style={{ left: pos[k][0] + "%", top: pos[k][1] + "%" }}
          />
        ))}
      </div>
    </div>
  );
}
