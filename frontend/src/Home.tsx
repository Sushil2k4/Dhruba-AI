import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  FlaskConical,
  Pause,
  Play,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import Sky from "./Sky";
import Architecture from "./observatory/Architecture";
import { Budget, Recovery } from "./observatory/Examples";

const chapters = [
  "Polaris",
  "Architecture",
  "Error budget",
  "Incident response",
  "Dashboard launch",
];
function jump(index: number, paused: boolean) {
  document.getElementById("scene-" + index)?.scrollIntoView({
    behavior:
      paused || matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
  });
}
function Actions() {
  return (
    <div className="actions">
      <Link className="btn primary" to="/dashboard">
        Launch dashboard <ArrowRight size={18} />
      </Link>
      <Link className="btn ghost" to="/lab">
        <FlaskConical size={17} /> Reliability Lab
      </Link>
    </div>
  );
}
function Scene({ index, children }: { index: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <section data-scene={index} id={"scene-" + index} className="scene chapter">
      <motion.div
        className="wrap stage"
        initial={reduce ? false : { opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -8% 0px" }}
        transition={{ duration: reduce ? 0 : 0.62, ease: [0.2, 0.7, 0.3, 1] }}
      >
        {children}
      </motion.div>
    </section>
  );
}
export default function Home({
  paused,
  pause,
}: {
  paused: boolean;
  pause: (value: boolean) => void;
}) {
  const [current, set] = useState(0);
  useEffect(() => {
    const spy = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting)
            set(Number((e.target as HTMLElement).dataset.scene));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    document.querySelectorAll("[data-scene]").forEach((el) => spy.observe(el));
    return () => spy.disconnect();
  }, []);
  return (
    <div data-active={current} className={"story" + (paused ? " paused" : "")}>
      <Sky paused={paused} />
      <section data-scene="0" id="scene-0" className="hero scene">
        <div className="wrap">
          <div className="kicker">
            <i /> AI-assisted service reliability
          </div>
          <h1>
            <span>
              <span>
                Dhruba <em>AI</em>
              </span>
            </span>
          </h1>
          <div className="motto">Constant Amidst Chaos.</div>
          <p>
            Track service health, trace failures to their source and verify
            recovery with live telemetry.
          </p>
          <Actions />
        </div>
        <svg className="sight" viewBox="-200 -200 400 400" aria-hidden="true">
          <defs>
            <linearGradient id="horizon">
              <stop stopColor="#c2dad7" stopOpacity=".15" />
              <stop offset=".6" stopColor="#b7cfca" />
              <stop offset="1" stopColor="#ff8a48" stopOpacity=".35" />
            </linearGradient>
          </defs>
          <g stroke="url(#horizon)" fill="none" strokeWidth=".42">
            <circle r="167" strokeDasharray=".7 4.55" strokeWidth="2.9" />
            <path d="M-170 0A170 170 0 0 1 0-170M0 170A170 170 0 0 0 170 0" />
            <ellipse rx="214" ry="74" transform="rotate(-28)" />
          </g>
          {Array.from({ length: 12 }, (_, n) => (
            <path
              key={n}
              d="M0 -165V-173"
              stroke="#fce7c6"
              strokeWidth=".6"
              transform={"rotate(" + n * 30 + ")"}
            />
          ))}
        </svg>
        <div className="star-label" aria-hidden="true">
          <i />α UMi<span>Polaris</span>
        </div>
      </section>
      <Scene index={1}>
        <Architecture />
      </Scene>
      <Scene index={2}>
        <Budget />
      </Scene>
      <Scene index={3}>
        <Recovery />
      </Scene>
      <Scene index={4}>
        <div className="launch">
          <div className="kicker">04 / Operations</div>
          <h2>
            See the system
            <br />
            <em>in motion.</em>
          </h2>
          <p>
            See what your services are doing right now. Open the dashboard for
            live measurements or run a controlled fault in the local lab.
          </p>
          <Actions />
        </div>
      </Scene>
      <div className="chapter-tools">
        <div className="wrap row">
          <button
            className="next"
            onClick={() => jump((current + 1) % chapters.length, paused)}
          >
            {current === 4 ? <ArrowUp /> : <ArrowDown />}
            {current === 0
              ? "Scroll to explore"
              : current === 4
                ? "Back to top"
                : "Next scene"}
          </button>
          <div className="chapters">
            <span className="scene-name">{chapters[current]}</span>
            <span>0{current + 1}</span>
            <div className="segments">
              {chapters.map((name, i) => (
                <button
                  key={name}
                  aria-label={"Go to " + name}
                  title={name}
                  onClick={() => jump(i, paused)}
                  aria-current={current === i ? "step" : undefined}
                />
              ))}
            </div>
            05
            <button
              className="playback"
              aria-label={(paused ? "Resume" : "Pause") + " motion"}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
