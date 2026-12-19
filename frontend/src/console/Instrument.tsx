import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { clock, fmt, type Stats } from "../api";
import type { createField } from "../observatory/field";
import Twin from "./Twin";
export type Condition = "steady" | "fault" | "verify" | "unknown";

// Draw only when visible. With reduced motion, redraw once per state change.
function Field({ state }: { state: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef(state);
  useEffect(() => {
    live.current = state;
    ref.current?.dispatchEvent(new Event("measurement"));
  }, [state]);
  useEffect(() => {
    const canvas = ref.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const parent = canvas.parentElement!;
    const root = canvas.closest(".console")!;
    let running = true,
      visible = false,
      frame = 0,
      previous = 0,
      t = 0,
      dpr = 1;
    let gpu: ReturnType<typeof createField> | undefined;
    let aimX = 0,
      aimY = 0,
      x = 0,
      y = 0;
    function draw(now: number) {
      frame = 0;
      if (!visible || document.hidden || !gpu || !running) return;
      const animate = !reduce.matches && !root.hasAttribute("data-paused");
      if (animate) frame = requestAnimationFrame(draw);
      if (animate && previous && now - previous < 32) return;
      const dt =
        animate && previous ? Math.min((now - previous) / 1000, 0.09) : 0;
      previous = now;
      t += dt;
      x += (aimX - x) * dt * 5;
      y += (aimY - y) * dt * 5;
      gpu.draw(t, 0, x, y, false, live.current);
      canvas.classList.add("ready");
    }
    function wake() {
      if (!frame && visible && gpu) frame = requestAnimationFrame(draw);
    }
    function size() {
      dpr = Math.min(
        window.devicePixelRatio || 1,
        1.6,
        1280 / Math.max(canvas.clientWidth, 1),
      );
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      wake();
    }
    function point(e: PointerEvent) {
      if (reduce.matches || root.hasAttribute("data-paused")) return;
      const box = parent.getBoundingClientRect();
      aimX = ((e.clientX - box.left) / box.width) * 2 - 1;
      aimY = 1 - ((e.clientY - box.top) / box.height) * 2;
    }
    function reset() {
      aimX = aimY = 0;
    }
    function lost(e: Event) {
      e.preventDefault();
      gpu = undefined;
      canvas.classList.remove("ready");
    }
    async function init() {
      try {
        const { createField } = await import("../observatory/field");
        if (!running) return;
        const gl = canvas.getContext("webgl2", {
          alpha: true,
          antialias: true,
          depth: true,
          powerPreference: "low-power",
        });
        if (!gl) return;
        gpu = createField(gl, true);
        size();
      } catch (e) {
        console.warn("Using the static service view.", e);
      }
    }
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    const resize = new ResizeObserver(size);
    const motion = new MutationObserver(wake);
    motion.observe(root, {
      attributes: true,
      attributeFilter: ["data-paused"],
    });
    viewport.observe(canvas);
    resize.observe(canvas);
    parent.addEventListener("pointermove", point);
    parent.addEventListener("pointerleave", reset);
    canvas.addEventListener("measurement", wake);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", init);
    reduce.addEventListener("change", wake);
    document.addEventListener("visibilitychange", wake);
    void init();
    return () => {
      running = false;
      cancelAnimationFrame(frame);
      viewport.disconnect();
      resize.disconnect();
      motion.disconnect();
      parent.removeEventListener("pointermove", point);
      parent.removeEventListener("pointerleave", reset);
      canvas.removeEventListener("measurement", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", init);
      reduce.removeEventListener("change", wake);
      document.removeEventListener("visibilitychange", wake);
      gpu?.dispose();
    };
  }, []);
  return (
    <>
      <canvas aria-hidden="true" ref={ref} />
      <svg aria-hidden="true" viewBox="0 0 300 300" className="wireframe">
        {Array.from({ length: 45 }, (_, k) => (
          <ellipse
            key={k}
            cx="150"
            cy="150"
            rx="128"
            ry="91"
            transform={"rotate(" + 4 * k + " 150 150)"}
          />
        ))}
      </svg>
    </>
  );
}
export function ServiceOrbit({ m }: { m: Stats }) {
  const [index, cycle] = useState(0);
  const values = [
    ["Success", fmt(m.success, "%", 3)],
    ["P95 latency", fmt(m.p95, " ms", 1)],
    ["Throughput", fmt(m.rps, "/s")],
    ["Budget left", fmt(m.remaining, "%", 1)],
  ];
  const condition: Condition = !m.healthy
    ? "fault"
    : m.success == null
      ? "unknown"
      : m.success < m.slo
        ? "verify"
        : "steady";
  return (
    <div className={"instrument orbit-view " + condition}>
      <Field state={m.success == null ? -1 : m.success / 100} />
      <svg aria-hidden="true" viewBox="0 0 300 300" className="calibration">
        <circle
          cx="150"
          cy="150"
          r="142"
          strokeDasharray="1 3"
          strokeWidth="6"
          opacity=".36"
        />
        {m.success != null && (
          <circle
            transform="rotate(-90 150 150)"
            cx="150"
            cy="150"
            r="149"
            pathLength="100"
            strokeDasharray={m.success + " 100"}
          />
        )}
      </svg>
      <button
        className="read-orbit"
        title="Cycle service measures"
        onClick={() => cycle((index + 1) % values.length)}
      >
        <span className="orbit-caption" aria-live="polite">
          <small>
            {values[index][0]} <ArrowRightLeft size={12} />
          </small>
          <b>{values[index][1]}</b>
        </span>
        <span className="sr-only">Show next service measure</span>
      </button>
    </div>
  );
}
export function Chamber({
  m,
  condition,
  healthy,
  mode,
}: {
  m: Stats | null;
  condition: Condition;
  healthy: boolean;
  mode: string;
}) {
  const [focus, select] = useState(0);
  const nodes = [
    [
      "Traffic",
      fmt(m?.rps, " req/s"),
      m?.total != null
        ? "≈ " + fmt(m.total, " requests", 0) + " · " + m.window
        : "No recent samples",
    ],
    [
      "Commerce API",
      healthy ? "Probe passing" : "Probe failing",
      "P95 " + fmt(m?.p95, " ms", 1) + " · " + fmt(m?.error, "% errors"),
    ],
    [
      "Prometheus",
      m?.scrape ? m.window + " window" : "No recent samples",
      m?.scrape ? "Last scrape · " + clock(m.scrape) : "Awaiting scrape",
    ],
  ];
  return (
    <div className="model">
      <div className={"instrument chamber " + condition}>
        <Twin focus={focus} flow={!!m?.rps} mode={mode} />
        {nodes.map(([name, value], i) => (
          <button
            key={name}
            className={"target pos" + i}
            aria-pressed={focus === i - 1}
            onClick={() => select(i - 1)}
            onFocus={() => select(i - 1)}
            onMouseEnter={() => select(i - 1)}
          >
            <span>{name}</span>
            <small>{value}</small>
          </button>
        ))}
      </div>
      <div className="focused-data" aria-live="polite" key={focus}>
        {nodes[focus + 1][2]}
      </div>
    </div>
  );
}
