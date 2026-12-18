import {
  ArrowRight,
  FlaskConical,
  Activity,
  Database,
  Server,
  ChartNoAxesCombined,
  AudioLines,
} from "lucide-react";
import { Link } from "react-router-dom";
import Sky from "./Sky";
const pipeline = [
  [AudioLines, "Traffic generator", "HTTP requests"],
  [Server, "Commerce API", "FastAPI"],
  [Database, "Prometheus", "5s scrape interval"],
  [Activity, "Dhruba engine", "Rules + SQLite"],
  [ChartNoAxesCombined, "Dashboard", "React + Recharts"],
] as const;
export default function Home() {
  return (
    <>
      <section className="hero">
        <Sky />
        <div className="wrap">
          <div className="eyebrow">
            <i className="dot" /> AI-assisted reliability monitoring
          </div>
          <h1>
            Constant Amidst
            <br />
            <em>Chaos.</em>
          </h1>
          <p>
            Monitor service health, track error budgets and investigate
            incidents with AI. Test recovery with real faults in a local
            reliability lab.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link className="btn primary" to="/dashboard">
              Launch dashboard <ArrowRight size={18} />
            </Link>
            <Link className="btn ghost" to="/lab">
              <FlaskConical size={17} /> Reliability Lab
            </Link>
          </div>
        </div>
      </section>
      <section className="wrap architecture">
        <div className="eyebrow">01 &nbsp; / &nbsp; Architecture</div>
        <h2>From request to insight</h2>
        <div className="pipeline">
          {pipeline.map(([Icon, name, desc]) => (
            <div key={name}>
              <div className="node">
                <Icon size={23} />
              </div>
              <strong>{name}</strong>
              <small>{desc}</small>
            </div>
          ))}
        </div>
        <p>
          Grafana reads the same Prometheus series for independent verification.
          Gemini reviews saved evidence only when you request an analysis.
        </p>
      </section>
      <section className="dark">
        <div className="wrap">
          <div className="eyebrow">
            02 &nbsp; / &nbsp; Reliability fundamentals
          </div>
          <h2>How much failure can a service afford?</h2>
          <div className="grid md:grid-cols-3 gap-9">
            {[
              [
                "SLI",
                "Measure success",
                "The share of requests that avoid a server error. External websites have a separate indicator based on HTTP probes.",
              ],
              [
                "SLO",
                "Set a target",
                "A 99.9% objective allows one failure per 1,000 requests on average. The remaining allowance is your error budget.",
              ],
              [
                "Burn rate",
                "Watch the pace",
                "At 2× over five minutes, the error fraction is twice the allowed share. Restoring service leaves earlier failures in that window.",
              ],
            ].map(([id, title, text]) => (
              <article key={id}>
                <span>{id}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
