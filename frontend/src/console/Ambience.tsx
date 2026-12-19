import { useEffect, useRef } from "react";

// A lightweight fixed sky behind the operational routes. The small star layer
// translates as a single surface. Pointer motion never updates React state.
export default function Ambience() {
  const sky = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sky.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function move(e: PointerEvent) {
      if (
        frame ||
        reduce.matches ||
        e.pointerType !== "mouse" ||
        el.closest("[data-paused]")
      )
        return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        el.style.setProperty(
          "--drift-x",
          (e.clientX / innerWidth - 0.5) * 32 + "px",
        );
        el.style.setProperty(
          "--drift-y",
          (e.clientY / innerHeight - 0.5) * 24 + "px",
        );
        if (e.target instanceof Element) {
          const panel = e.target.closest<HTMLElement>(
            ".tiles .tile,.scenarios button,.monitor,.record-row",
          );
          if (panel) {
            const r = panel.getBoundingClientRect();
            panel.style.setProperty("--pointer-x", e.clientX - r.left + "px");
            panel.style.setProperty("--pointer-y", e.clientY - r.top + "px");
          }
        }
      });
    }
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, []);
  return (
    <div ref={sky} className="ambient" aria-hidden="true">
      <div />
    </div>
  );
}
