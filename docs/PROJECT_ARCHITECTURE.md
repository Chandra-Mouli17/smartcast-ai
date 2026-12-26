# Project architecture

## Clinical patient routes

The Doctor Portal route group includes `/doctor/patients`, the compact `/doctor/patients/[patientId]` overview and the detailed `/doctor/patient-view`. The client clinical workspace owns the fictional session. The clinical patient service projects directory rows, overview fields and separately authorized read-only details from dashboard and Smart Wallet sources. Shared UI primitives provide the responsive layout, theme and keyboard interaction. [Doctor Portal architecture](DOCTOR_PORTAL_ARCHITECTURE.md), [Security architecture](SECURITY_ARCHITECTURE.md)

## Request and data flow

`App Router page → sensor-service factory → SensorService interface → simulated adapter → deterministic fixtures`

`Server fixtures → hydration → shared TelemetryProvider → deviceSnapshot → Home, Battery, Monitoring and Notifications`

Server Components read the sensor service and pass serializable values to presentation components. AppShell receives server-rendered children and selects the landing page, authentication frame, patient shell or standalone navigation. Interactive components, theme controls and the chart use client boundaries. Only theme and language preferences use browser storage. Navigation and route metadata share a typed route registry.

Monitoring uses the same telemetry provider as Home and Battery, shows packet freshness separately from device connection, and links to the existing session-scoped Symptom Diary. The shared sensor contracts define unavailable, normal and abnormal classifications and a separately typed orientation estimate for future algorithm output. No symptom or sensor display changes the simulated clinical alert fixtures. [Telemetry architecture](TELEMETRY_ARCHITECTURE.md)

Doctor Monitoring uses the clinical workspace's authorized fixed replay. The domain service validates ranges, projects valid, missing and invalid samples, computes per-series statistics, and serializes the scoped dataset for browser-only CSV. Recharts and the paged raw-data table consume the same projection. Patient Monitoring keeps its own live simulation controls.

Clinical record and symptom review routes share the existing Wallet fixtures and typed read-only projections. Preview and download actions recheck document ownership. Symptom comparison projects the selected time window through the same historical analytics service without expanding the range or replacing missing readings. Mutable patient services remain scoped to a single demo session.

`createClinicalCare` provides clinician-session notes, treatment revisions, cast events and a typed audit stream to the two patient-scoped authoring routes. It reuses the treatment baseline, validates commands against the clinical policy, and returns cloned read projections. Clinical authoring payloads stay in memory and are never routed through Patient View or the patient Wallet.

`createClinicalDashboard` authorizes individual sources before supplying them to the pure clinical timeline aggregator. Its separate Patient View projection resolves the same clinician session on the read-only policy surface and composes permitted baseline Wallet and mapped telemetry data.

## Directory responsibilities

| Path | Purpose |
| --- | --- |
| `src/app/` | Route modules, metadata, global styles, root layout and custom 404 |
| `src/components/ui/` | Typed primitives, interactive patterns and theme selector |
| `src/components/layout/` | Responsive app shell, page header and placeholder presentation |
| `src/components/dashboard/` | Connectivity, battery and sensor indicators |
| `src/components/charts/` | ChartContainer, selectable sensor trends and battery charge chart |
| `src/features/device/` | Patient home, battery, scenario controls, status and technical notification preview |
| `src/features/monitoring/` | Domain-specific telemetry presentation |
| `src/features/landing/` | Public content, compact header, scoped styles and reusable role links |
| `src/features/auth/` | Portal forms, steps, transient session, recovery and pairing |
| `src/lib/` | Environment validation, theme initialization, locale registry, role and form helpers |
| `src/services/` | Sensor adapters, bounded telemetry simulator and isolated mock authentication service |
| `src/types/` | Telemetry, profile, challenge, session and service contracts |
| `src/constants/` | Typed route registry |
| `src/data/mock/` | Fixed synthetic sensor and fictional account fixtures |
| `public/` | Original cast illustration and robots policy |
| `tests/` | Native Node service and project logic tests |
| `tests/smoke/` | Local HTTP route and not-found checks |
| `tests/browser/` | Local Chrome layout, theme and interaction checks |
| `docs/` | Architecture, roadmap and evidence |

## Authentication simulation

Each mounted root `DemoProvider` owns one `AuthService` instance and an optional demo session. Its in-memory adapter supports returning sign-in across client navigation. It stores neither forms nor credentials on a server. `AuthFrame` holds unfinished onboarding state only while visiting the authentication routes. The flow uses route replacement for dependent steps and explicit Back controls. Missing prerequisites lead to a restart screen. The public patient preview remains available. The clinical route group renders its own layout and requires a verified demo account. See [Security architecture](SECURITY_ARCHITECTURE.md).

Pairing maps the demo code to the same fictional device used by the telemetry service. Skipping pairing hides samples until the user explicitly previews a paired device. Profile continues to report the account's pairing choice. The greeting uses Ari from the fictional profile fixture. The demo account retains the entered name and emergency phone as identity defaults for Smart Wallet. The legacy onboarding age remains an onboarding input only. See [authentication flows](AUTHENTICATION_FLOW.md) for state lifetimes and walkthroughs.

## Clinical dashboard simulation

The independent clinical route group owns the dashboard adapter and navigation. The service returns relationship-filtered patient, activity, appointment, device and notification projections to the shared clinical shell. See [Doctor Portal architecture](DOCTOR_PORTAL_ARCHITECTURE.md).

## Smart Wallet simulation

The demo session owns a separate medical-profile adapter. Wallet routes use this shared in-memory profile, and its instance is replaced on sign-in, sign-out and reset. Medical data uses its own types, entry validation and source labels. Clinical temperature and the other manual vital signs have no dependency on cast telemetry. See [Smart Wallet architecture](SMART_WALLET_ARCHITECTURE.md).

The session also owns a separate in-memory medical-record adapter. Medical Records has a single nested Wallet route. Search, detail selection, editing and transfer progress run client-side. The browser requests only bundled sample previews and downloads from `public/wallet-samples/`. See [document storage and security requirements](SMART_WALLET_ARCHITECTURE.md#phase-07b-medical-records).

The symptom diary has a separate typed session adapter and one nested Wallet route. The adapter validates and stores patient-reported observations in UTC. The browser filters history and renders recorded scores as points with a text table. No network or storage operation persists an observation. See [diary service and future integration](SMART_WALLET_ARCHITECTURE.md#phase-07c-symptom-diary).

## Shared device simulation

Server route components call `readDevice()` for a deterministic server snapshot. After hydration the shared provider uses the browser clock and an initial synthetic history. Active subscribers share one five-second timer. Fixed mode retains the historical fixtures without running a timer. See [telemetry architecture](TELEMETRY_ARCHITECTURE.md) for the provider contract, test mode, range selection, validation and future ESP32-C3 Mini integration.

The in-memory demo provider keeps an optional scenario override separate from the authentication context. Only components using the device context need to respond when it changes. Without an override, a patient who skipped pairing sees an unpaired state. The public preview defaults to connected. Signing in or out, expiry, reset and reload clear overrides and replace the simulator for the new session scope. Choosing a scenario never changes the account. The selector is under **Demo pages** in the patient footer.

`deviceSnapshot` in `src/services/device.ts` combines server history and the selected scenario. Its discriminated result carries pairing and status. Only states with readings expose a non-null latest sample and history. Timestamps are stored in UTC and shown in local time after hydration. Staleness is an explicit test case, with no inferred freshness interval.

| Scenario | Display rule |
| --- | --- |
| Connected | Latest simulated sensor values, charge and last successful sample time |
| Disconnected | Link down. Preserve the prior readings and original time with a previous-readings notice |
| Stale telemetry | Link remains connected but readings are explicitly marked as previous |
| Connecting or Loading | Show progress and withhold telemetry. These manual demo states remain until changed |
| Device not paired | No samples or battery history. Offer a separate paired preview |
| Data unavailable | Empty history. Do not create values or dates |
| Error | Failed read or simulated error. Offer a retry |
| Missing charge | Keep earlier history, omit the gauge and charging label, show unavailable in the final table row |
| Charging | Show a known charging flag alongside the sample percentage |
| Missing sensors or partial failure | Keep available fields, mark missing channels and show the last valid time where available |
| Paused simulation | Retain readings until resumed and mark missed updates in the history |

The battery series uses the recorded charge directly. A null charge creates a gap and a recorded zero remains numeric. An absent charging flag is unknown. The gauge and chart express charge only. No low-charge threshold, battery health metric, remaining-time prediction or physical measurement circuit is assumed. The notification preview derives a single technical event from the same state. There is no notification queue, delivery or acknowledgement system.

## Sensor contract and units

Every sample carries a synthetic device ID, a `source: simulated` discriminator, ISO 8601 UTC sample timestamp, and last-seen timestamp. The original four fixed timestamps remain available in deterministic mode. Connection state is a simulated sample field, not a live connectivity check.

- The current prototype has one FSR channel exposing uncalibrated raw ADC counts. This supersedes the earlier four-channel proposal in the unchanged handover. Fixtures assume 12-bit ADC counts (0–4095); this is a demo acquisition convention, not a confirmed ESP32 pin/range specification. Real acquisition and per-sensor calibration remain future work. Never interpret counts as Newtons or compartment pressure.
- BME280 temperature uses °C, relative humidity uses % RH, and atmospheric pressure uses hPa. Atmospheric pressure is not limb compartment pressure.
- MPU6050 three-axis acceleration uses m/s² and angular velocity uses rad/s. These are documented frontend SI conventions for scaled readings, not raw register values; a future ingestion adapter must convert validated hardware payloads accordingly. No motion algorithm is implemented.
- Battery charge uses percent, plus charging state; it does not represent battery health.

`SensorService` exposes asynchronous `getLatest(deviceId)` and `getHistory(deviceId)`. The simulated adapter rejects unknown devices and clones returned data so callers cannot mutate backing fixtures. Its data is deterministic, with no random values or current-time dependence.

A future API adapter must authorise the patient and device relationship on the server before fetching records. Replace public prerendering and demo overrides with patient-scoped access. Validate identity, source, units, timestamp ordering, completeness, charge range and optional fields. Keep connectivity and freshness independent. Define a freshness policy with the backend and preserve the last successful timestamp on failed reads. Extend the source discriminator and derive UI labels from the validated source. Existing clinical caveats must remain.

## Environment, security and accessibility

The app works with no environment file. Only `NEXT_PUBLIC_DATA_SOURCE=simulated` is accepted. `.env*`, private keys, logs, generated output and dependencies are ignored; `.env.example` is the sole environment template exception.

AppShell handles the public authentication frame and patient shell. The nested doctor layout handles the clinical navigation and checks the resolved demo identity. Client-only policy controls provide a fictional demonstration. Server authentication, role and relationship checks, database RLS, consent controls and audit logging are required for real records.

Basic response headers prevent MIME sniffing and framing and restrict unused device permissions. Robots metadata and `public/robots.txt` discourage indexing; they are not access controls. A production CSP, operational security review and deployment configuration belong to later integration work; no compiler/security checks are disabled.

The [design system](DESIGN_SYSTEM.md) defines the palette, keyboard conventions and responsive shell. The same registry drives desktop, tablet and phone navigation in the order Home, Monitoring, Battery, Smart Wallet and Profile. Notifications and settings are secondary. The doctor demonstration uses a standalone header. The development component gallery returns a 404 in production.

At `/`, AppShell passes through the public page, which renders its own landmarks and reuses the brand and theme preference. Its static content includes the existing local SVG. The header and demo entry links use client interactions. The login page reads the optional role query at request time. Only single values of `patient` and `doctor` affect the selected preview. Missing, repeated or unknown values show the chooser. Never use the query as proof of identity or authorisation.
