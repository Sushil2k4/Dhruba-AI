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
function jump(index: number) {
  document
    .getElementById("scene-" + index)
    ?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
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
export default function Home() {
  const [paused, pause] = useState(false);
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
          <div className="kicker">AI-assisted observability</div>
          <h1>
            <span>
              <span>Constant</span>
            </span>{" "}
            <span>
              <span>
                Amidst <em>Chaos.</em>
              </span>
            </span>
          </h1>
          <p>
            Monitor service health, track error budgets and investigate
            incidents with AI. Test recovery in a live reliability lab.
          </p>
          <Actions />
        </div>
        <div className="star-label" aria-hidden="true">
          <i />
          Polaris<span>α UMi</span>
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
          <div className="kicker">Operations</div>
          <h2>
            From orbit to
            <br />
            <em>operations.</em>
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
            onClick={() => jump((current + 1) % chapters.length)}
          >
            {current === 4 ? <ArrowUp /> : <ArrowDown />}
            {current === 0
              ? "Scroll to explore"
              : current === 4
                ? "Back to top"
                : "Next scene"}
          </button>
          <div className="chapters">
            <span>0{current + 1}</span>
            <div className="segments">
              {chapters.map((name, i) => (
                <button
                  key={name}
                  aria-label={"Go to " + name}
                  title={name}
                  onClick={() => jump(i)}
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
