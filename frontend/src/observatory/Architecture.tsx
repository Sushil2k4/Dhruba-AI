import { useState } from "react";
import {
  AudioLines,
  Server,
  Database,
  Activity,
  ChartNoAxesCombined,
  ChartSpline,
  Sparkles,
} from "lucide-react";

const nodes = [
  [
    14,
    14,
    AudioLines,
    "Traffic generator",
    "Sends a steady stream of requests to the demo store, making the effects of a fault measurable.",
  ],
  [
    38,
    30,
    Server,
    "FastAPI",
    "Serves the commerce endpoints and exposes request counts, latency buckets and service health to Prometheus.",
  ],
  [
    62,
    46,
    Database,
    "Prometheus",
    "Scrapes the service every five seconds. The engine queries these time series to measure success, latency and budget use.",
  ],
  [
    38,
    62,
    Activity,
    "Dhruba engine",
    "Evaluates reliability rules and records incidents, evidence and recovery events in SQLite. Website probes run separately.",
  ],
  [
    14,
    78,
    ChartNoAxesCombined,
    "Dashboard",
    "Polls the monitoring API to display service metrics, external website checks and saved incident evidence.",
  ],
  [
    86,
    30,
    ChartSpline,
    "Grafana",
    "Queries the same Prometheus series independently so you can cross-check the dashboard.",
  ],
  [
    62,
    78,
    Sparkles,
    "Gemini",
    "On request, reviews saved incident evidence and suggests possible causes and next checks. Its hypotheses need verification.",
  ],
] as const;
const edges = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [2, 5],
  [3, 6],
];
export default function Architecture() {
  const [index, set] = useState(3);
  const [, , Icon, label, description] = nodes[index];
  return (
    <>
      <div className="intro">
        <div className="kicker">01 / Architecture</div>
        <h2>
          Follow the
          <br /> <em>signal.</em>
        </h2>
        <p>
          Explore how a request becomes evidence. Select any component to trace
          its role.
        </p>
        <div className="node-info" aria-live="polite">
          <h3>
            <Icon size={19} />
            {label}
          </h3>
          <p>{description}</p>
        </div>
      </div>
      <div
        className="mesh"
        role="group"
        aria-label="Illustrative system architecture"
      >
        <svg
          className="wires"
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {edges.map(([a, b]) => (
            <line
              key={b}
              x1={nodes[a][0]}
              x2={nodes[b][0]}
              y1={nodes[a][1]}
              y2={nodes[b][1]}
              stroke={index === a || index === b ? "#ff7449" : "#7a9896"}
              strokeWidth="1.4"
              vectorEffect="non-scaling-stroke"
              strokeDasharray={b === 6 ? "4 4" : undefined}
            />
          ))}
        </svg>
        {edges.map(([a, b]) => (
          <i
            key={b}
            className="packet"
            style={{
              left: nodes[a][0] + "%",
              top: nodes[a][1] + "%",
              width: "24%",
              transform: nodes[a][0] > nodes[b][0] ? "scaleX(-1)" : undefined,
              height: "16%",
              scale: b === 5 ? "1 -1" : undefined,
              animationDelay: -0.44 * b + "s",
            }}
          />
        ))}
        {nodes.map(([x, y, Glyph, name], i) => (
          <button
            className="station"
            key={name}
            style={{ left: x + "%", top: y + "%" }}
            aria-pressed={i === index}
            onMouseEnter={() => set(i)}
            onFocus={() => set(i)}
            onClick={() => set(i)}
          >
            <svg viewBox="0 0 120 88" aria-hidden="true">
              <path d="M4 48L60 20L116 48V58L60 86L4 58Z" fill="#061c22" />
              <path d="M4 42L60 14L116 42V51L60 79L4 51Z" fill="#294047" />
              <path d="M4 40L60 68L116 40M60 68V78" fill="none" />
              <path className="face" d="M4 30L60 2L116 30V39L60 67L4 39Z" />
              <path d="M4 30L60 58L116 30M60 58V67" fill="none" />
            </svg>
            <Glyph size={26} />
            <span>{name}</span>
          </button>
        ))}
        <div className="diagram-key">Illustrative data flow</div>
      </div>
    </>
  );
}
