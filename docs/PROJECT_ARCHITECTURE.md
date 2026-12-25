# Project architecture

## Request and data flow

`App Router page → sensor-service factory → SensorService interface → simulated adapter → deterministic fixtures`

`Monitoring page → MonitoringView → metric cards + ChartContainer → client-side Recharts chart`

Server Components read the sensor service and pass serializable values to presentation components. AppShell receives server-rendered children and selects the landing page, authentication frame, patient shell or standalone navigation. Interactive components, theme controls and the chart use client boundaries. Only theme and language preferences use browser storage. Navigation and route metadata share a typed route registry.

## Directory responsibilities

| Path | Purpose |
| --- | --- |
| `src/app/` | Route modules, metadata, global styles, root layout and custom 404 |
| `src/components/ui/` | Typed primitives, interactive patterns and theme selector |
| `src/components/layout/` | Responsive app shell, page header and placeholder presentation |
| `src/components/dashboard/` | Connectivity, battery and sensor indicators |
| `src/components/charts/` | Small client-side temperature chart |
| `src/features/monitoring/` | Domain-specific telemetry presentation |
| `src/features/landing/` | Public content, compact header, scoped styles and reusable role links |
| `src/features/auth/` | Portal forms, steps, transient session, recovery and pairing |
| `src/lib/` | Environment validation, theme initialization, locale registry, role and form helpers |
| `src/services/` | Sensor adapter selection and isolated mock authentication service |
| `src/types/` | Telemetry, profile, challenge, session and service contracts |
| `src/constants/` | Typed route registry |
| `src/data/mock/` | Fixed synthetic sensor and fictional account fixtures |
| `public/` | Original cast illustration and robots policy |
| `tests/` | Native Node service and project logic tests |
| `tests/smoke/` | Local HTTP route and not-found checks |
| `tests/browser/` | Local Chrome layout, theme and interaction checks |
| `docs/` | Architecture, roadmap and evidence |

## Authentication simulation

Each mounted root `DemoProvider` owns one `AuthService` instance and an optional demo session. Its in-memory adapter supports returning sign-in across client navigation. It stores neither forms nor credentials on a server. `AuthFrame` holds unfinished onboarding state only while visiting the authentication routes. The flow uses route replacement for dependent steps and explicit Back controls. Missing prerequisites lead to a restart screen. Direct dashboard access remains public.

The simulation shares only a fictional device ID with the telemetry fixtures. Skipping pairing leaves the sample readings unchanged. See [authentication flows](AUTHENTICATION_FLOW.md) for state lifetimes, walkthroughs and requirements for a future server adapter.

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

The [design system](DESIGN_SYSTEM.md) defines the palette, keyboard conventions and responsive shell. The same registry drives desktop, tablet and phone navigation in the order Home, Monitoring, Battery, Smart Wallet and Profile. Notifications and settings are secondary. The doctor demonstration uses a standalone header. The development component gallery returns a 404 in production.

At `/`, AppShell passes through the public page, which renders its own landmarks and reuses the brand and theme preference. Its static content includes the existing local SVG. Only the header needs client interactions. The login page reads the optional role query at request time. Only single values of `patient` and `doctor` affect the selected preview. Missing, repeated or unknown values show the chooser. Never use the query as proof of identity or authorisation.
