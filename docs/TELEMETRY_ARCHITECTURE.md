# SmartCast AI telemetry architecture

## Active prototype

The current frontend assumes an ESP32-C3 Mini, **one FSR** (`fsr-1`), a BME280 and an MPU6050 pending final hardware confirmation. The original four-FSR proposal remains in the master handover. The charge measurement circuit and charging signal remain provisional. The application generates synthetic readings locally.

| Input | Representation and limitations |
| --- | --- |
| Contact force variation | A channel list with a stable identifier, integer raw ADC counts and explicit uncalibrated status. The simulator assumes a 0–4095 count range. The electrical range on the actual board still needs confirmation. No conversion to physical force or pressure is applied. |
| BME280 | Environmental temperature in °C, relative humidity in % RH and atmospheric pressure in hPa. Air pressure appears in patient technical details and in the Doctor Portal analytics workspace. Sensor placement and ambient effects require testing. |
| MPU6050 | Acceleration X/Y/Z in m/s² and angular velocity X/Y/Z in rad/s. The movement card shows the Euclidean magnitude of acceleration, including gravity. The angular speed series shows the magnitude of angular velocity. Neither value identifies an activity or medical condition. |
| Battery | Charge in percent or null. An optional Boolean indicates charging. No battery health estimate, time prediction or low-charge threshold is supplied. |

A future additional FSR requires a new configured ID, corresponding validated acquisition data, channel selection in the UI and independent calibration. Channel count follows configuration rather than a fixed four-element tuple.

## Data flow and lifecycle

1. The Next.js route loads the existing `SensorService` history for a stable server-rendered demonstration. The four fixtures run from 06:12 to 06:15 UTC on 26 December 2026. The clinical workspace reuses the final bundled packet at the authorized patient's recorded observation time, 15 minutes before its demo session anchor. The packet keeps this timestamp during the session. Offline, unknown and unassigned device fixtures supply no replacement packets. Server rendering and hydration use the same initial patient markup and UTC formatting.
2. The mounted demo provider creates one `TelemetryProvider` in memory per document. Home, Monitoring, Battery and the notification preview read the same stable snapshot through `useSyncExternalStore`. Changing routes retains the timeline. The selected demo state affects presentation and simulation together. Only theme and language preferences persist in browser storage.
3. The first active subscriber initialises the stream. In live mode the simulator seeds the history ending at the current clock and publishes a new UTC packet every five seconds. It stops the timer on last unsubscribe, pause or loss of connectivity. When the user returns after a missed interval it catches up to the current time. There is no background network traffic from the simulator.
4. The typed `TelemetryProvider` contract in `src/types/telemetry.ts` exposes `subscribe`, `getSnapshot`, `setMode`, `intervalMs` and `fixed`. Subscription returns a cleanup callback. A snapshot is undefined before initialisation, null on failure or a chronological array of samples. Configuration and scenario selection are local demo features. Real device control will need a separate authorised interface.
5. `deviceSnapshot` projects the history into paired or unpaired states. Only states with a last sample expose readings. The simulation controls under **Demo pages** remain independent of the account's pairing decision. Signing out or resetting clears the override.

## Reproducibility and history

`createTelemetryProvider({ intervalMs: 5000, seed: 42 })` uses a time-indexed synthetic signal. The clock is injectable. An identical seed and timestamp produce identical measurements. The default clock is the current browser time. Update cadence is a demonstration choice, independent of eventual firmware sampling rates.

Open [deterministic Monitoring](http://127.0.0.1:3000/patient/monitoring?simulation=fixed) in a fresh document for a fixed seed, the original four final samples and no interval timer. Client navigation keeps this mode until reload. Open the [ordinary monitoring URL](http://127.0.0.1:3000/patient/monitoring) in a new document to use the current clock. Fixed mode also works on Home and Battery.

The buffer covers at most seven days with a 600-entry limit. Synthetic backfill uses one-minute spacing for the latest hour, five minutes through six hours, 15 minutes through one day and two hours for older samples. Compaction uses those age buckets, retaining the newest sample and preferring missing readings in a bucket. Chart selection limits density and preserves transitions to and from unavailable data. These points are representative samples, not clinical aggregates or a permanent record. The table uses the displayed series and is generated on expansion. Battery shows the latest 12 samples in live mode and the original four in fixed mode.

Internal timestamps are ISO 8601 UTC strings. After hydration, dates, time labels, tooltips and tables use the browser's local time zone. Machine-readable `time` elements retain UTC. The range control selects an elapsed duration ending at the latest successful update. Disconnection, pausing and stale scenarios keep that timestamp and identify the retained data explicitly.

The 15-second freshness interval is an engineering display setting of three simulated five-second packet intervals. Freshness uses recorded time separately from connection state. The explicit stale scenario demonstrates the delayed state, and fixed patient mode evaluates freshness at its frozen final packet time. Technical details keep exact sample and last received timestamps. Sensor channels can remain unavailable even if the packet is current.

### Future algorithm contracts

`SensorClassification` allows normal, abnormal or unavailable for movement and FSR-related pressure classification. `OrientationEstimate` describes roll, pitch and yaw in degrees in an explicit reference frame. Available results require an evaluation timestamp and algorithm identity and version. The present simulator supplies unavailable results. MPU6050 angular velocity remains in rad/s. Any classification or orientation estimate requires the validated algorithm supplied by the hardware and algorithm team.

## Doctor analytics history and statistics

`/doctor/monitoring` reads a patient-and-device-scoped replay through the clinical workspace. The fixed provider's bounded series is shifted to end at the mapped patient's authorized observation time, matching the clinical profile. The historical demo injects deterministic missing sensor packets while preserving packet timestamps and connection state. Offline, unknown and unassigned demo devices supply their existing availability state without replacement samples. The patient portal keeps its separate shared live simulation.

Preset intervals end at the latest recorded packet. Custom start and end are local wall times converted to UTC and applied inclusively, with a maximum elapsed span of seven days. The chart, table, statistics and export consume the same filtered packets. Missing channels and invalid values remain separate states, and both appear as gaps. Zero is valid. MPU6050 acceleration magnitude uses the Euclidean norm of three finite axes. Individual acceleration and gyroscope axes use separate series and summaries, and axes share a chart only when their units match.

Each series reports the latest valid value and timestamp, minimum, maximum, arithmetic mean, median and sample standard deviation. Standard deviation uses the denominator `n - 1` and is unavailable for fewer than two valid values. An even-sized median averages the middle pair. Counts use one state per packet per selected series. A missing packet is represented only where the replay records a gap. Sensor-specific summaries exclude missing and invalid values and preserve the original precision internally.

Packet age uses the shared 15-second engineering display setting. Connectivity, current packet channel availability, and the range's latest valid sample are separate concepts. The hardware adapter must eventually supply actual packet timestamps, calibration provenance and confirmed units. Physical force or pressure conversions, orientation, movement classification and clinical alert evaluation require validated inputs and algorithms.

## Validation and missing data

The adapter validates source, device identity, canonical UTC times, connection state, channel identity, uncalibrated ADC units and bounds, numeric finiteness, percentage ranges and optional charging flags. Motion vectors must contain three finite values when supplied. Invalid output yields an error state. Null means unavailable and numeric zero remains valid. Sample validation is a frontend data-quality check, with no security or clinical guarantees.

- **Partial sensor failure** removes humidity and FSR data. **Missing sensor data** removes environmental, FSR and motion readings while preserving battery and connectivity. Cards show the latest valid time when available.
- **Missing charge** omits charging status and the gauge. **Data unavailable** exposes no sample. **Loading**, **Connecting**, **Device not paired** and **Error** withhold readings. Retry returns to the connected demo.
- **Disconnected**, **Stale telemetry** and **Paused simulation** freeze the buffer. Stale is an explicit test state, independent of connection status. Pause and Resume are available in the default live simulation. After a gap longer than 1.5 update intervals the simulator inserts a null marker at the first missed interval. This is a chart continuity rule only. Recharts does not join lines across nulls.

## Future backend and hardware work

Replace the mock adapter with a server-authorised feed. The proposed ESP32-C3 firmware will acquire sensor packets and send them over an authenticated, encrypted transport to a backend ingestion service. The web client should receive validated history and ordered updates for a device it is authorised to view. Design the backend contract for device identity, source, units, calibration version, clock drift, last seen, sequencing, duplicates, buffering, reconnects, loss and freshness. Authenticate ownership and patient relationships on the server, enforce database access policies and audit access. Never ship device credentials or privileged keys in the frontend.

Before using hardware data, confirm board pin mapping, ADC behaviour, battery circuitry, sensor placement, temperature and humidity response, motion offsets and units. Characterise the FSR's nonlinear response, creep, hysteresis and movement artefacts individually. Any medical interpretation, warning algorithm or threshold requires separate development and appropriate clinical validation. Phase 06 provides no diagnosis, fall detection, healing assessment or safety classification.

## Verification

Use `npm test` for sample validation, deterministic ranges, timers, cleanup, gaps and bounded storage. Use `npm run test:monitoring` against a loopback server for live navigation, chart selection, keyboard controls, time zones, device scenarios, hydration and responsive screenshots. See [development progress](DEVELOPMENT_PROGRESS.md) for actual results.
