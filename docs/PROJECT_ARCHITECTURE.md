# Project architecture

## Request and data flow

`App Router page → sensor-service factory → SensorService interface → simulated adapter → deterministic fixtures`

`Monitoring page → MonitoringView → reusable panels + client-side Recharts chart`

Server Components read the service and pass serializable values to presentation components. Only the chart needs a client boundary. No browser storage, external API calls or credentials are used. Navigation and route metadata share a typed route registry.

## Directory responsibilities

| Path | Purpose |
| --- | --- |
| `src/app/` | Route modules, metadata, global styles, root layout and custom 404 |
| `src/components/ui/` | Reusable panel primitive |
| `src/components/layout/` | Site navigation and placeholder presentation |
| `src/components/dashboard/` | Shared portal links |
| `src/components/charts/` | Small client-side temperature chart |
| `src/features/monitoring/` | Domain-specific telemetry presentation |
| `src/lib/` | Pure environment validation |
| `src/services/` | Sensor contract adapter and selection boundary |
| `src/types/` | Readonly domain telemetry contracts |
| `src/constants/` | Typed route registry |
| `src/data/mock/` | Fixed synthetic sensor fixtures |
| `public/` | Static robots policy |
| `tests/` | Native Node service and project logic tests |
| `tests/smoke/` | Local HTTP route and not-found checks |
| `docs/` | Architecture, roadmap and evidence |

`features/auth`, `features/patient`, `features/doctor`, `features/wallet`, `hooks` and `providers` are intentionally deferred until they contain working behavior. Their present route placeholders reuse a shared component. No empty directories or placeholder modules are needed. Future stateful workflows should introduce those modules when the relevant phase starts.

## Sensor contract and units

Every sample carries a synthetic device ID, a `source: simulated` discriminator, ISO 8601 UTC sample timestamp, and last-seen timestamp. Samples are fixed at 2026-01-01 10:00–10:03 UTC. Connection state is a simulated sample field, not a live connectivity check.

- Four identified FSR channels expose raw ADC counts and explicit uncalibrated status. Fixtures assume 12-bit ADC counts (0–4095); this is a demo acquisition convention, not a confirmed ESP32 pin/range specification. Real acquisition and per-sensor calibration remain future work. Never interpret counts as Newtons or compartment pressure.
- BME280 temperature uses °C, relative humidity uses % RH, and atmospheric pressure uses hPa. Atmospheric pressure is not limb compartment pressure.
- MPU6050 three-axis acceleration uses m/s² and angular velocity uses rad/s. These are documented frontend SI conventions for scaled readings, not raw register values; a future ingestion adapter must convert validated hardware payloads accordingly. No motion algorithm is implemented.
- Battery charge uses percent, plus charging state; it does not represent battery health.

`SensorService` exposes asynchronous `getLatest(deviceId)` and `getHistory(deviceId)`. The simulated adapter rejects unknown devices and clones returned data so callers cannot mutate backing fixtures. Its data is deterministic, with no random values or current-time dependence.

A future API adapter can implement the same interface at `src/services/sensor-service.ts`. It must validate untrusted payloads, handle failures/stale data, and explicitly extend the source discriminator for live data. UI labels must then derive from the source rather than imply that real data is simulated. Existing clinical caveats must remain. No live adapter or runtime payload validator is required while all inputs are local typed fixtures.

## Environment, security and accessibility

The app works with no environment file. Only `NEXT_PUBLIC_DATA_SOURCE=simulated` is accepted. `.env*`, private keys, logs, generated output and dependencies are ignored; `.env.example` is the sole environment template exception.

All routes are public. Portal names convey navigation only. Before any real patient data is introduced, implement authentication, server-side role/relationship checks, database RLS, consent controls and audit logging. Supabase and FastAPI are future integrations.

Basic response headers prevent MIME sniffing and framing and restrict unused device permissions. Robots metadata and `public/robots.txt` discourage indexing; they are not access controls. A production CSP, operational security review and deployment configuration belong to later integration work; no compiler/security checks are disabled.

The layout includes semantic landmarks, a skip link, visible keyboard focus and readable default typography. Navigation wraps on narrow screens. The chart can scroll within its container and has a textual table alternative. UI/UX final design, browser interaction tests and full accessibility evaluation remain later work.
