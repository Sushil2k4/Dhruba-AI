<img src="frontend/public/star.svg" width="54" alt="Pole Star">

# Dhruba AI

**Constant Amidst Chaos.**

Dhruba AI is a local reliability lab for a running FastAPI service. Introduce HTTP errors, latency or an outage, follow the incident through recovery, and see why a healthy service can still exceed its error budget.

Prometheus supplies the measurements. Deterministic rules open and resolve incidents. Gemini can review the evidence on request. All monitoring and recovery features work without an API key.

[**Watch the 48-second demo**](https://www.youtube.com/watch?v=FEtxxHqfa9M)

This recording shows Dhruba AI detecting a controlled HTTP fault in the local lab. It ends before recovery is confirmed. For the full sequence, see [A fault and its recovery](#a-fault-and-its-recovery).

![Dhruba AI overview](docs/visual-review/after/opening.jpg)

## Explore the interface

The React 19 and TypeScript frontend uses Vite, Framer Motion and Recharts. A custom WebGL 2 renderer uses GLSL shaders to fold Polaris into signal paths and an error-budget ring as you scroll. The Overview includes illustrative exercises. Operational readings come from the monitoring API.

| View | What to look for |
| --- | --- |
| [Overview](docs/visual-review/after/chapter1.jpg) | Select a component to follow a request through the system. |
| [Dashboard](docs/visual-review/after/dashboard.jpg) | Cycle the health instrument, compare success against the SLO and review [website probes](docs/visual-review/after/probes.jpg). |
| [Reliability Lab](docs/visual-review/after/lab.jpg) | Inspect traffic, the API and Prometheus in an isometric SVG view. |
| [Incidents](docs/visual-review/after/incidents.jpg) | Select a recovery time to open the incident, inspect logs and review [saved Gemini analysis](docs/visual-review/after/case.jpg). |

Pause motion from the page controls. The interface respects reduced-motion preferences and provides SVG fallbacks when WebGL is unavailable. See the [screenshot gallery](docs/visual-review/README.md) for mobile layouts and intermediate scroll positions.

## Start locally

Start Docker Desktop with Linux containers and Docker Compose v2 or later. Open PowerShell in the repository root. The first command creates a local configuration only if you do not already have one.

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
docker compose up -d --build --wait
docker compose ps
```

Open [Dhruba AI](http://localhost:5173) or go straight to the [dashboard](http://localhost:5173/dashboard). Allow two or three five-second scrapes for rates. Startup windows may have incomplete coverage.

| Service | Local address | Purpose |
|---|---|---|
| React and Nginx | [5173](http://localhost:5173) | Four views and same-origin API proxy |
| FastAPI backend | [8000/docs](http://localhost:8000/docs) | Interactive OpenAPI explorer |
| Demo service | [8001/metrics](http://localhost:8001/metrics) | Instrumented products and orders |
| Prometheus | [9090](http://localhost:9090) | Time series and PromQL |
| Grafana | [3000/d/dhruba](http://localhost:3000/d/dhruba) | Provisioned viewer dashboard |
| Traffic generator | Internal only | One to five local requests per second |

Ports bind to IPv4 loopback. Keep this unauthenticated lab on a trusted laptop. Use `docker compose logs -f backend` for troubleshooting and `docker compose down` to stop. Named volumes preserve SQLite records and Prometheus history. Demo orders, active faults and the recent log buffer live in memory.

## How it works

```mermaid
flowchart LR
  T[Traffic generator] -->|HTTP| D[FastAPI commerce service]
  D -->|scraped every 5s| P[(Prometheus)]
  P -->|PromQL| B[FastAPI reliability engine]
  P --> G[Grafana]
  B <-->|settings, probes and incidents| S[(SQLite)]
  B <-->|health, logs and local faults| D
  B <-->|bounded GET| W[Public websites]
  B <-->|selected evidence on demand| A[Gemini]
  B <-->|REST and polling| U[React console]
```

- **Monitoring** uses HTTPX, Uvicorn, FastAPI, Python Prometheus Client and the Prometheus HTTP API. The traffic generator has a fixed local destination.
- **Reliability** compares request success to a selectable SLO. The console uses TypeScript, Vite, Tailwind CSS, Lucide, Recharts and Framer Motion.
- **Incidents** preserve detection evidence, logs, transitions and recovery durations in SQLite. Background monitoring continues with the browser closed.
- **Investigation** uses the Google Gen AI Python SDK and Pydantic. The console can download a Markdown postmortem after resolution.
- **Reliability Lab** changes actual application responses. The browser never manufactures observations.

See [engineering notes](docs/engineering.md) for trade-offs, safety boundaries and interpretation.

## Run a failure and recovery exercise

1. Show the [dashboard](http://localhost:5173/dashboard) with a 5m window and a 99.9% SLO. Compare throughput and latency with Grafana.
2. Open [Reliability Lab](http://localhost:5173/lab), choose **Elevated HTTP errors**, select **25%** and start. The rate is a probability. Short samples will vary.
3. Watch the 20-second error rate rise. Follow an open incident to see its triggering threshold, measured values and logs. Error-rate and burn-rate rules may both open.
4. Click **Analyze with AI** if configured. Assess the evidence behind the suggested cause. Without a key the console explains how to enable it.
5. Return to the lab and select **Restore normal operation**. Wait for the rolling rule window to clear and two healthy observations. Review [incident history](http://localhost:5173/incidents), the timeline and measured recovery time.
6. Compare current health with the five-minute budget. Older failures still count. With Gemini configured, download the resolved incident's AI postmortem.

Other scenarios delay requests by 500, 1,000 or 2,000 ms, or cause health and business endpoints to return 503. The readiness endpoint remains available so monitoring continues.

### External website checks

Under **Dashboard → External websites**, add a public URL you are authorized to monitor, a name, an interval of 15–3,600 seconds and an SLO. Watch the first response code, time and probe count. Pause, resume or remove the monitor there. Registration validates the destination. A successful probe is a separate observation.

The backend limits registration to 12 sites, validates every redirect destination and blocks non-public addresses. Probe availability is the fraction of completed GET checks ending in 2xx. Two consecutive failures trigger a website incident and two successes verify recovery. The lab cannot target websites. Traffic generator requests never go to registered URLs.

## Reliability math

For a selected 5m, 15m or 1h window, let N be observed requests, F be 5xx responses and S be the SLO as a fraction.

| Measure | Calculation |
|---|---|
| Availability SLI | 100 × (N − F) / N |
| Error rate | 100 × F / N |
| Allowed failures | N × (1 − S) |
| Burn rate | (F / N) / (1 − S) |
| Budget consumed | 100 × burn rate |
| Budget remaining | 100 − consumed percentage, including negatives |
| MTTR | Mean of resolution minus detection across resolved demo incidents |

The demo treats 4xx as served requests. No usable samples means insufficient data. Estimates use counter increases, so counts can be fractional. Burn below 1× consumes less than the allowance, 1× uses it exactly and above 1× exceeds it. The UI flags 80–100% consumption as at risk. An SLO is an operational target. An SLA is a contractual agreement. This project has no customer SLA.

Every five seconds the detector checks health and evaluates fresh 20-second metrics. Defaults are errors above 5%, P95 above 400 ms or burn above 14× over that rule window. Metric rules require at least ten estimated requests. Two consecutive violations create one ACTIVE record per service and rule. An analysis can mark it INVESTIGATING. A good evaluation marks it RECOVERING. A relapse returns it to ACTIVE. Two consecutive good evaluations mark it RESOLVED. Health probes use independent consecutive outcomes.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Empty | Optional backend secret |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | [Google model reference](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite) |
| `TRAFFIC_RPS` | 4 | Integer, limited to 1–5 |
| `LOCAL_DEMO` | true in Compose | Enables local fault controls on both APIs |
| `VITE_GITHUB_URL` | Empty | Public repository URL at build time. Until supplied the button opens GitHub repository search. |

Keep credentials in the ignored `.env` file. Leave [`.env.example`](.env.example) free of secrets. Every `VITE_` variable is public build configuration. After changing the key or model, run `docker compose up -d --force-recreate backend`. After changing the repository link, run `docker compose up -d --build frontend`. Compose supplies the backend's internal `PROMETHEUS`, `DEMO` and `DB_PATH` values.

Gemini receives incident metrics and selected log entries on demand. Successful structured responses are cached per incident. The six fields cover summary, suspected cause, evidence, impact, recommendations and uncertainty. No actions or tool calls are granted. The first postmortem request generates an analysis if one hasn't been cached. A live model response requires a valid key, access to the chosen model and available quota. A saved result remains available after a key or model change. Review the original evidence before accepting a diagnosis.

Keep secrets out of monitored URLs. The application stores and displays the configured address. URL fragments are discarded. Use the dashboard for fault control so the restore action is recorded in the incident timeline.

## API guide

The [interactive schema](http://localhost:8000/docs) includes request models. All paths below start with `/api`.

| Method | Path |
|---|---|
| GET | `/health`, `/metrics/overview`, `/metrics/history`, `/reliability` |
| GET, PATCH | `/settings` for SLO, thresholds and evaluation window |
| GET, POST | `/sites` |
| PATCH, DELETE | `/sites/{id}` with a paused flag for PATCH |
| GET | `/incidents`, `/incidents/{id}`, `/lab/status` |
| POST | `/incidents/{id}/analyze`, `/incidents/{id}/postmortem` |
| POST | `/lab/start`, `/lab/restore` |

Use `?window=5m`, `15m` or `1h` for metrics and site summaries. Times in the JSON API are Unix seconds. The browser displays local time and reports use UTC.

## Verify changes

Use Python 3.12 and Node 22 with npm for local development. Docker users can run the application without installing either on the host.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r backend/requirements.txt -r demo-app/requirements.txt pytest
Push-Location backend
..\.venv\Scripts\python -m pytest -q
Pop-Location
npm ci --prefix frontend
npm run check --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
docker compose config -q
```

For an opt-in integration run, wait for a healthy stack with default settings and at least 20 seconds of traffic. Run `.\.venv\Scripts\python backend/tests/live.py`. It compares all three dashboard windows to Prometheus, independently estimates P95 from bucket rates and checks Grafana's five query expressions. It also registers a temporary example.com monitor, checks scheduled probes and a pause across an interval, resumes and removes it. Each fault runs until detection and is restored before checking verified recovery, deduplication and MTTR. Allow about four minutes. This test leaves genuine incidents in SQLite. Avoid simultaneous simulations, setting changes and existing monitors with the exact test URL `https://example.com/?dhruba=qa`.

The [GitHub Actions workflow](.github/workflows/ci.yml) is configured to run the offline tests, TypeScript, lint, frontend build and Compose image builds on pushes and pull requests. CI requires no Gemini key. The live exercise and browser checks run separately.

For an optional read-only browser regression check, start the stack and use an installed Google Chrome with Playwright. The suites click through the four pages, check filtering, chart windows, motion fallbacks and responsive widths, and intercept a dashboard request in that browser to exercise error handling.

```powershell
.\.venv\Scripts\python -m pip install playwright
.\.venv\Scripts\python frontend/tests/browser.py
.\.venv\Scripts\python frontend/tests/observatory.py
.\.venv\Scripts\python frontend/tests/console.py
```

## A fault and its recovery

![Dashboard showing the effect of a controlled failure on request success](docs/visual-review/after/dashboard.jpg)

These screenshots show a local test. The service can pass its current health check while failures still count against the five-minute budget.

| Fault detected | Waiting for healthy evaluations | Recovery confirmed |
| --- | --- | --- |
| ![Active fault](docs/visual-review/after/active.jpg) | ![Verifying recovery](docs/visual-review/after/verifying.jpg) | ![Verified recovery](docs/visual-review/after/recovered.jpg) |

## Limits

One backend worker and one in-memory demo process are assumed. A restart resets evaluation streaks. Probe samples support one hour of history. Probe availability measures reachability from the backend's network only. Short SLO windows, histogram interpolation and polling introduce sampling effects. Anonymous Grafana viewer access and local fault controls are for a trusted demonstration environment. No public deployment or automated remediation is included.

## License

All rights reserved. See [LICENSE](LICENSE) for the project notice. Third-party dependencies retain their own licenses.
