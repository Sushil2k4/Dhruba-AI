import { useEffect, useRef } from "react";
import type { createField } from "./observatory/field";

// One clock controls camera, scroll interpolation and particle flight. Nothing
// in the render loop writes to React state or intercepts native scrolling.
export default function Sky({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hold = useRef(paused);
  useEffect(() => {
    hold.current = paused;
  }, [paused]);
  useEffect(() => {
    const el = canvas.current!;
    const pages = Array.from(
      el.closest("main")!.querySelectorAll<HTMLElement>("[data-scene]"),
    );
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const controls = pages.map((page) =>
      page.querySelector<HTMLElement>("[data-reading]"),
    );
    let gpu: ReturnType<typeof createField> | undefined;
    let id = 0,
      visible = true,
      disposed = false,
      previous = 0,
      t = 0,
      aimX = 0,
      aimY = 0,
      x = 0,
      y = 0,
      reading = -1,
      chapter = 0,
      target = 0,
      dpr = 1,
      mobile = false,
      dirty = true;
    const step = (now: number) => {
      if (!visible || document.hidden || disposed || !gpu) return;
      const dt = Math.min((now - previous) * 0.001, 0.06);
      if (!hold.current) id = requestAnimationFrame(step);
      if (!dirty && (hold.current || now - previous < (mobile ? 32 : 20)))
        return;
      const ease = 1 - Math.exp(-dt * 6);
      if (!hold.current) {
        x += (aimX - x) * ease;
        y += (aimY - y) * ease;
        t += dt;
        chapter += (target - chapter) * (1 - Math.exp(-dt * 10));
      } else chapter = target;
      previous = now;
      dirty = false;
      const model = controls[Math.round(chapter)];
      const next = Number(model?.dataset.reading ?? -1);
      reading =
        reading < 0 || next < 0 || hold.current
          ? next
          : reading + (next - reading) * ease;
      gpu.draw(t, chapter, x, y, mobile, reading);
      el.classList.add("painted");
    };
    function wake() {
      dirty = true;
      cancelAnimationFrame(id);
      id = requestAnimationFrame(step);
    }
    function update() {
      target = 0;
      for (let i = 1; i < pages.length; i++) {
        const top = pages[i].getBoundingClientRect().top;
        if (top > innerHeight) break;
        target = i - Math.min(1, Math.max(0, top / innerHeight));
      }
      if (hold.current) wake();
    }
    function resize() {
      mobile = el.clientWidth <= 800;
      dpr = Math.min(
        devicePixelRatio || 1,
        mobile ? 1.65 : 1.45,
        2050 / el.clientWidth,
      );
      el.width = Math.round(el.clientWidth * dpr);
      el.height = Math.round(el.clientHeight * dpr);
      update();
      wake();
    }
    const aim = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      aimX = (e.clientX / innerWidth) * 2 - 1;
      aimY = 1 - (e.clientY / innerHeight) * 2;
    };
    const suspend = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(id);
      el.classList.remove("painted");
      gpu = undefined;
    };
    async function init() {
      if (media.matches || disposed) return;
      try {
        const { createField } = await import("./observatory/field");
        if (disposed || media.matches) return;
        const gl = el.getContext("webgl2", {
          alpha: true,
          antialias: true,
          depth: true,
          powerPreference: "low-power",
        });
        if (gl) {
          gpu = createField(gl);
          resize();
          chapter = target;
        }
      } catch (error) {
        console.warn("Falling back to the still sky.", error);
        el.classList.remove("painted");
      }
    }
    const motion = () => {
      if (media.matches) {
        cancelAnimationFrame(id);
        gpu?.dispose();
        gpu = undefined;
        el.classList.remove("painted");
      } else void init();
    };
    const changes = new MutationObserver(wake);
    for (const page of pages)
      changes.observe(page, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-reading"],
      });
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      wake();
    });
    observer.observe(el);
    window.addEventListener("pointermove", aim, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", wake);
    el.addEventListener("resume", wake);
    el.addEventListener("webglcontextlost", suspend);
    el.addEventListener("webglcontextrestored", init);
    media.addEventListener("change", motion);
    void init();
    return () => {
      disposed = true;
      cancelAnimationFrame(id);
      changes.disconnect();
      observer.disconnect();
      window.removeEventListener("pointermove", aim);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", wake);
      el.removeEventListener("resume", wake);
      el.removeEventListener("webglcontextlost", suspend);
      el.removeEventListener("webglcontextrestored", init);
      media.removeEventListener("change", motion);
      gpu?.dispose();
    };
  }, []);
  useEffect(() => {
    canvas.current?.dispatchEvent(new Event("resume"));
  }, [paused]);
  return (
    <div className="night" aria-hidden="true">
      <img src="/polar.svg" alt="" />
      <canvas ref={canvas} />
    </div>
  );
}
