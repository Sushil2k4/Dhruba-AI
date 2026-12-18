# Engineering notes

## What counts as a request?

The traffic generator runs independently of the dashboard. Its only destination is the Docker service `demo:8001`. A semaphore bounds concurrency so a slow endpoint cannot accumulate an unbounded backlog. FastAPI times product and order calls with a monotonic clock through response creation. That includes the injected delay and excludes client network time. The demo keeps a bounded ring of structured log entries. Health, readiness, logs, fault controls and scrapes are outside the request SLI.

For these routes, all 5xx responses count against the service. A 4xx indicates a client-side problem for this exercise and counts as a served request. This classification can hide bad application behavior behind a 4xx. A production definition should follow the user journey.

## Why Prometheus?

Counters, classic histograms, reset-aware rate calculations and range queries fit this workload. Python exposes `shop_requests_total{route,status}`, `shop_duration_seconds` and `shop_healthy`. Routes come from a fixed set. Status codes allow a single counter family to describe both outcomes. The demo initializes zero-valued series for the expected status codes so the first simulated 500 has a baseline.

Prometheus scrapes every five seconds. The API applies `increase` per counter before summing to handle restarts. Interpolation at window edges means totals are estimates and can be fractional. The UI marks rounded counts with ≈. The mean divides duration sum rate by count rate. P95 uses `histogram_quantile` over bucket rates aggregated by upper bound. Quantile accuracy depends on the bucket boundaries.

The summary uses the entire selected window. The chart uses successive short rates within that window, normally 20 seconds and 48 seconds for the one-hour view. A short spike can be large on the chart and small in the aggregate. The 99.9% line shows the current target throughout history. Missing samples stay blank. If a scrape fails or ages past 15 seconds the API reports unavailability. The independent health loop can still detect a service outage.

## Rolling objectives

At 99.9%, the allowed fraction is 0.001. For 2,000 requests, the budget allows two failures. One observed failure consumes 50% and burns at 0.5×. Three failures consume 150%, leave −50% and burn at 1.5× over that same window. Each new window recomputes the denominator and numerator. Old errors age out. No restore action can refund a failure.

An SLI is a measurement. An SLO is a team target for that measurement. A contractual SLA can define customer commitments and remedies. This project has no contractual SLA. Its short windows make an interview demonstration practical. A real team might evaluate a rolling 28-day SLO and alert across several shorter intervals.

## Decisions and evidence

One Uvicorn process runs two background loops. The internal detector evaluates every five seconds using a default 20-second window. Metric rules require at least ten estimated requests and a fresh scrape. Missing evidence breaks the metric streak. Independent health checks require no request minimum. External monitors each check at their own interval. Two failed probes trigger an incident even if the historical availability window still meets its objective.

Two consecutive violations open an incident. A partial unique index enforces one unresolved row per service and rule. The triggering measurement and selected logs remain immutable while later observations update separate columns. A successful AI analysis can move an active incident to INVESTIGATING. One good observation starts RECOVERING. A relapse returns to ACTIVE. A second good observation records RESOLVED. Detection and resolution are measured by the observer and include polling and verification delay.

MTTR averages resolution time minus detection time across completed Commerce API incidents. Concurrent rules count separately. Restarting the backend clears consecutive counts and retains SQLite history. Removing a website archives any unresolved record without assigning a recovery time. Pausing does not resolve an incident.

## External checks

The backend performs bounded streaming GETs, checks the response status and discards content. Only final 2xx responses succeed. TLS failures, blocked destinations, timeouts and non-2xx outcomes count as failed probes. The display shows total probe time through response headers, including resolution and redirects. Intervals start after completion. A pause can overlap an in-flight check. Only completed probes contribute to availability. Missed intervals during shutdown are unknown.

The URL policy permits HTTP and HTTPS on default ports without embedded credentials. Each hop resolves again. The backend rejects a mixed private/public answer set, connects to one validated IP and preserves Host, TLS SNI and certificate verification. HTTPX proxy inheritance and automatic redirects are disabled. The client follows at most three redirects manually. This follows the [OWASP SSRF prevention guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html). Real deployments should enforce network-level egress controls as well. Do not put private tokens in monitored URLs. SQLite stores the configured URL in clear text.

## Why keep AI separate?

Rules need reproducible thresholds and timestamps. Gemini receives a bounded detection snapshot only after an explicit request. Site names, URLs, request bodies and credentials are excluded. The model has no tools. Pydantic checks structure, while the operator must assess whether the conclusions follow from the evidence. An incident has one cached interpretation. Postmortems combine that interpretation with verified timestamps and events available after resolution.

## Deployment choices

Compose provides reproducible DNS, loopback port bindings and persistent volumes on a laptop. Kubernetes would add control-plane administration without improving this single-node exercise. Production work would start with identity and access controls, secrets management, network policy, probe isolation, alert routing, retention limits, multi-window objectives and a single elected evaluator or distributed coordination.
