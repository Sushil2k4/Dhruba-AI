import { useState } from "react";
import {
  ArrowRight,
  Check,
  AlertTriangle,
  RotateCcw,
  Activity,
  Radar,
} from "lucide-react";
import { Link } from "react-router-dom";

// Walkthrough only. The live dashboard always reads server-calculated metrics.
export function Budget() {
  const [failed, change] = useState(6);
  const available = 10 - failed;
  return (
    <>
      <div className="intro">
        <div className="kicker">02 / Error budget</div>
        <h2>
          What can you
          <br />
          <em>afford to lose?</em>
        </h2>
        <p>
          A 99.9% service level objective (SLO) allows 10 failures in 10,000
          requests. Move the slider to see how the measured success rate (SLI)
          compares.
        </p>
      </div>
      <div
        data-reading={Math.max(0, available / 10)}
        className={"lesson" + (available < 0 ? " over" : "")}
      >
        <div className="annot">Illustrative model · 10,000 requests</div>
        <div className="row">
          <label htmlFor="failures">Failed requests</label>
          <output htmlFor="failures">{failed}</output>
        </div>
        <input
          id="failures"
          type="range"
          min="0"
          max="20"
          value={failed}
          onChange={(e) => change(+e.target.value)}
        />
        <div className="row readout">
          <span>
            Success SLI <b>{(100 - failed / 100).toFixed(2)}%</b>
          </span>
          <span>SLO 99.9%</span>
        </div>
        <div className="compare">
          <i style={{ width: 100 - failed * 5 + "%" }} />
        </div>
        <div className="row axis">
          <span>99.8%</span>
          <span>100%</span>
        </div>
        <div className="row readout">
          <span>Error budget</span>
          <b>
            {available >= 0
              ? available * 10 + "% left"
              : -available * 10 + "% over"}
          </b>
        </div>
        <div className="blocks">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className={i < available ? "full" : ""} />
          ))}
        </div>
        <div className="row readout">
          <span>Burn rate</span>
          <b>{(failed / 10).toFixed(1)}×</b>
        </div>
        <div className="compare">
          <i style={{ width: failed * 5 + "%" }} />
        </div>
        <div className="row axis">
          <span>0×</span>
          <span>1×</span>
          <span>2×</span>
        </div>
        <p aria-live="polite">
          {available < 0
            ? "The failure rate exceeds the allowance."
            : available === 0
              ? "At 1×, the full allowance is used."
              : available + " more failures would use the full budget."}
        </p>
      </div>
    </>
  );
}

const events = [
  [
    AlertTriangle,
    "First violation",
    "A measurement crosses a threshold. The engine waits for the next evaluation to rule out an isolated spike.",
  ],
  [
    Radar,
    "Incident detected",
    "A second consecutive breach opens an incident. Dhruba saves the triggering value, threshold and service evidence.",
  ],
  [
    RotateCcw,
    "Fault removed",
    "The service is reset. Earlier failures can still appear in the measurement window, so recovery is unconfirmed.",
  ],
  [
    Activity,
    "Recovery in progress",
    "One healthy evaluation has arrived. The incident stays open until the next check also passes.",
  ],
  [
    Check,
    "Resolution confirmed",
    "Two consecutive healthy checks confirm recovery. The engine records the resolution time and recovery duration.",
  ],
] as const;
export function Recovery() {
  const [index, show] = useState(1);
  return (
    <>
      <div className="intro">
        <div className="kicker">03 / Incident response</div>
        <h2>
          From breach
          <br />
          <em>to recovery.</em>
        </h2>
        <p>
          Follow a simulated breach from the first warning to resolution. See
          why removing a fault is only the start of recovery.
        </p>
        <Link className="try" to="/lab">
          Try a fault in the lab <ArrowRight size={16} />
        </Link>
      </div>
      <div
        data-reading={[0.65, 1, 0.52, 0.19, 0][index]}
        className="lesson steps"
      >
        <div className="annot">Illustrative incident timeline</div>
        {events.map(([Icon, name, text], i) => (
          <div className="milestone" key={name}>
            <button onClick={() => show(i)} aria-expanded={i === index}>
              <Icon size={18} />
              {name}
            </button>
            {index === i && <p>{text}</p>}
          </div>
        ))}
      </div>
    </>
  );
}
