# Dhruba AI visual review

Chrome captured the production app at 100% zoom with a 1440 × 900 viewport and one device pixel per CSS pixel. The baseline is `265946f` on `ui-overhaul`. The monitoring data changed between sessions. The dip on the dashboard comes from a controlled failure in the local Commerce API.

| Page | Before | After |
| --- | --- | --- |
| Opening | [![Previous opening](before/opening.jpg)](before/opening.jpg) | [![New opening](after/opening.jpg)](after/opening.jpg) |
| Dashboard | [![Previous dashboard](before/dashboard.jpg)](before/dashboard.jpg) | [![New dashboard](after/dashboard.jpg)](after/dashboard.jpg) |
| Reliability Lab | [![Previous lab](before/lab.jpg)](before/lab.jpg) | [![New lab](after/lab.jpg)](after/lab.jpg) |
| Incidents | [Previous full history](before/incidents.jpg) | [New full history](after/incidents.jpg) |
| Investigation | [![Previous evidence](before/case.jpg)](before/case.jpg) | [![New evidence](after/case.jpg)](after/case.jpg) |
| Full Overview | [Previous scroll document](before/overview.jpg) | [New scroll document](after/overview.jpg) |

## Follow the camera

One fixed WebGL canvas changes shape during the scroll. A full-page screenshot only records one camera position. The viewport captures below show the individual scenes.

| Scene | Before | After | Interaction |
| --- | --- | --- | --- |
| Polaris | [Opening](before/opening.jpg) | [Cursor response](after/polaris.jpg) | [Transition to signal paths](after/transition.jpg) |
| Architecture | [Diagram](before/chapter1.jpg) | [Component map](after/chapter1.jpg) | Select or focus a component to read its role. |
| Error budget | [Calculator](before/chapter2.jpg) | [Budget ring](after/chapter2.jpg) | [20 failed requests in the illustrative model](after/breach.jpg) |
| Incident response | [Steps](before/chapter3.jpg) | [Breach](after/chapter3.jpg) | [Resolution in the walkthrough](after/resolution.jpg) |
| Launch | [Closing scene](before/chapter4.jpg) | [Closing scene](after/chapter4.jpg) | Open the dashboard or the lab. |

## Inspect a live failure

| HTTP fault and detection | Waiting for verification | Backend-confirmed recovery |
| --- | --- | --- |
| [![Fault](after/active.jpg)](after/active.jpg) | [![Pending](after/verifying.jpg)](after/verifying.jpg) | [![Recovered](after/recovered.jpg)](after/recovered.jpg) |

The Lab uses an isometric SVG cutaway. Its animation represents traffic and fault modes. Packet spacing is illustrative. The status, timing, threshold checks, incidents and recovery come from the existing services. The [expanded evidence and timeline](after/evidence.jpg) show the saved INC-037 investigation. The [website form](after/probes.jpg) uses the same service controls as the dashboard.

## Mobile review

The 390 × 844 captures show the local service during recovery from a separate outage test. Each screen reflects its own capture time. All demo incidents were subsequently resolved.

[Overview](mobile/opening.jpg) · [Dashboard](mobile/dashboard.jpg) · [Lab](mobile/lab.jpg) · [Incidents](mobile/incidents.jpg) · [Investigation](mobile/case.jpg)

## What changed during review

- Joined gaps at the center of the folded vanes, reduced orbit weight and moved the recovery waveform clear of the timeline.
- Added a soft mask under the navigation and scroll controls after reviewing an intermediate frame.
- Fixed narrow-screen overflow and a chart resize issue. Long failure messages expand within each recorded log row.
- Verified motion pause across routes, GPU program cleanup and switching reduced motion while the app is open.

## Remaining limits

The full incident list still involves substantial scrolling on phones. Compact screens leave less room for the budget sculpture behind the calculator. The static fallback preserves navigation and all controls but loses the continuous camera movement. These reviews used Chrome with software WebGL and emulated phone sizes. Hardware GPU performance, physical touch devices, Safari and Firefox remain unverified.
