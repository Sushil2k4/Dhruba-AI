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
    86 - (i.recovery_duration! / high) * 74,
  ]);
  const trace = pos.map(([x, y]) => x + "," + y).join(" ");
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
          {Array.from({ length: 9 }, (_, n) => (
            <polyline
              key={n}
              points={trace}
              transform={`translate(0 ${n * 10.5}) scale(1 ${1 - n * 0.108})`}
              opacity={n === 0 ? 0.9 : 0.32 - n * 0.031}
              fill="none"
              stroke="currentColor"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {samples.map((i, k) => (
          <Link
            key={i.id}
            className={i.severity.toLowerCase()}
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
