import { useState, useEffect, useCallback } from "react";
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const result = await r.json().catch(() => ({}));
    throw Error(
      typeof result.detail === "string"
        ? result.detail
        : r.status === 422
          ? "Check the submitted values."
          : "Monitoring API unavailable. Check the local services.",
    );
  }
  return r.headers.get("content-type")?.includes("json")
    ? r.json()
    : ((await r.text()) as T);
}
export function usePoll<T>(path: string) {
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({
    path,
  });
  const [tick, bump] = useState(0);
  const refresh = useCallback(() => bump((x) => x + 1), []);
  useEffect(() => {
    let live = true;
    let timer: number;
    async function load() {
      try {
        const data = await api<T>(path);
        if (live) set({ path, data });
      } catch (err) {
        if (live) set({ path, error: (err as Error).message });
      }
      if (live) timer = window.setTimeout(load, 5000);
    }
    load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [path, tick]);
  return {
    ...(path === state.path ? state : { data: undefined, error: undefined }),
    refresh,
  };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, clear: () => setError("") };
}
export type Metric = number | null | undefined;
export type Stats = {
  success: Metric;
  error: Metric;
  burn: Metric;
  remaining: Metric;
  consumed: Metric;
  p95: Metric;
  mean: Metric;
  rps: Metric;
  mttr: Metric;
  window: string;
  slo: number;
  healthy: boolean;
  scrape: number;
  refreshed: number;
  total: Metric;
  failed: Metric;
  objective: string;
};
export type Incident = {
  id: number;
  service: string;
  service_name: string;
  rule: string;
  metric: string;
  threshold: number;
  triggering_value: number;
  latest: number;
  severity: string;
  status: string;
  detected_at: number;
  updated_at: number;
  resolved_at: Metric;
  recovery_duration: Metric;
  archived?: boolean;
};
export type Detail = Incident & {
  analysis: Record<string, string | string[]> | null;
  model: string;
  evidence: Stats & { logs?: Record<string, string | number>[] };
  events: { kind: string; timestamp: number; description: string }[];
};
export type Site = Pick<Stats, "success" | "slo" | "objective" | "total"> & {
  id: number;
  name: string;
  url: string;
  interval: number;
  paused: boolean;
  detail: string | null;
  ok: number | null;
  checked_at: Metric;
  duration: Metric;
};
export const fmt = (n: Metric, unit = "", digits = 2) =>
  n == null
    ? "—"
    : n.toLocaleString("en-US", { maximumFractionDigits: digits }) + unit;
export const date = (t: Metric) =>
  t ? new Date(t * 1000).toLocaleString() : "—";
export const clock = (t: number) =>
  new Date(t * 1000).toLocaleTimeString("en-GB");
export const targets = [99, 99.5, 99.9, 99.99];
export const code = (id: number) => "INC-" + String(id).padStart(3, "0");
