# Doctor Portal architecture

## Dashboard and clinical shell

`/doctor/sign-in` is the clinical entry point. The clinical route group owns the Doctor Portal layout, navigation, access screens and theme control. `/doctor/dashboard` shows authorized fictional previews. The desktop sidebar reflows into wrapped navigation on tablet and mobile. Patients opens the Phase 08B directory. Monitoring, Alerts, Appointments, Reports, Settings and Profile show planned availability. `/doctor/patient-view` shows an assigned fictional patient's identity fields after a dedicated relationship check and retains the active clinician identity.

### Phase 08B patient directory and profiles

`/doctor/patients` reads directory entries from the same session workspace as the dashboard. Counts reflect authorized rows before search or filters. Search uses case-insensitive names and reference IDs. Filters combine connectivity, unresolved alert category and cast-record availability. The fixtures have no treatment status. The latest permitted activity or observation determines recent activity. Upcoming follow-up sorting puts unscheduled rows last and uses name and ID to break ties. The table reflows into labelled cards at narrower container widths. Directory and dashboard demo controls share the workspace's loading, empty and error states.

`/doctor/patients/[patientId]` reads a patient-scoped projection after checking the active demo session and care relationship. An identifier with insufficient access and an unknown identifier show the same generic result. Directory and dashboard profile links use internal patient IDs. The workspace adapter checks the current authentication adapter session on every clinical read. Account switching, sign-out, expiry and reset discard the scoped workspace.

The clinical profile reuses the Smart Wallet baseline medical fixtures and manually recorded vital signs. The scheduled appointment and any follow-up date recorded in the treatment record are shown as separate sources. The fixed telemetry provider supplies a sample for the explicitly mapped demo patient and device. Other profiles show their connectivity state and omit sensor values where none are available. Alert cards use the same authorized recipient and resolution checks as the dashboard. Acknowledged unresolved alerts remain visible. Monitoring is a read-only summary. Records and symptoms, the full clinical timeline, and clinical editing belong to later phases.

| Phase 08 area | Intended capability |
| --- | --- |
| Clinical workspace | Multi-patient dashboard, authorized directory and individual clinical profiles |
| Review | Advanced sensor analysis, medical records, symptom diary and symptom-to-sensor trend comparison |
| Care | Attributed clinical notes, treatment management, clinical timeline, appointments and follow-ups |
| Patient View | Read-only approved patient-facing fields with the clinician's identity and access audit |
| Alerts | Critical clinical notifications, acknowledgment, escalation and documented clinical review |
| Reports | Scoped clinical report generation, with audit and private document handling |

### Dashboard service and metrics

`createClinicalDashboard` owns a dashboard snapshot and notification read markers within the clinical layout. The layout creates the adapter only for a valid verified demo doctor and replaces it when the identity or session changes. The adapter checks entry authorization before loading and before reading notification previews. Each projection uses the existing patient, resource and alert policies. In particular, an alert requires both a valid care relationship and an authorized recipient. Activity uses the permission for its source resource. Errors reveal unavailable totals and offer retry. Empty data yields real zeros in the simulation.

| Metric | Calculation |
| --- | --- |
| Assigned patients | Count of patient previews allowed by the current care relationships |
| Active connected devices | Authorized previews whose mapped device status is Connected, one fixture device per patient |
| Unresolved critical alerts | Authorized critical fixtures whose latest resolution event is absent or reopened, regardless of acknowledgment |
| Today’s follow-ups | Authorized, non-cancelled appointments whose calendar date matches today in the browser’s local timezone |

Follow-up previews are future scheduled or confirmed appointments in date order. Fixtures are generated from the session clock so dates are reproducible with a test clock. The bell shows authorized unread previews. Marking a preview read changes only its session marker. Expiry or leaving the session discards it. The preview does not deliver messages or mutate alert acknowledgment, clinical review, or resolution.

## Patient View

The requesting clinician remains the actor. The patient ID denotes the resource subject, and never becomes a session identity. A dedicated read-only permission and active care relationship are required. The production backend should return an allowlisted projection filtered to the permitted patient-facing fields. Authorize endpoint actions separately and reject all mutations in the read-only surface. Record clinician and patient identifiers separately in the access audit. Exclude patient account settings, credentials and privileged device controls. Never mint a patient session for a clinician or route this view through the patient portal.

## Clinical alerts and escalation

```mermaid
flowchart LR
  Device["Hardware observations"] --> API["Secure backend ingestion"]
  API --> Algorithm["Validated medical algorithm"]
  Algorithm --> Alert["Alert + observation references"]
  Alert --> Recipient["Check recipient authorization"]
  Recipient --> Notify["Deliver minimal notification"]
  Notify --> Ack["Acknowledgment"]
  Ack --> Review["Clinical review"]
  Review --> Escalate["Escalation"]
  Review --> Resolve["Resolution"]
  Escalate --> Recipient
```

`ClinicalAlert` defines alert, patient and device identifiers, source, category, triggering observation references, creation time, recipients and delivery attempts, acknowledgment, review, escalation and resolution history. Categories are critical, warning, informational and technical. They describe future contract values. Phase 07D sets no clinical thresholds, alert timing or condition detection. The existing simulated device tiles and patient diary do not produce clinical alerts.

The backend should verify recipient authorization when enqueuing, delivering, retrying and opening an alert. Viewing or acknowledging a clinical alert requires the explicit recipient, an allowed account and current care relationship. A patient should only receive patient-appropriate messages explicitly addressed to them after a separate policy check. Expired or revoked access should prevent delivery and subsequent retrieval. The demo policy tests these recipient boundaries without a delivery adapter.

A future outbox should support in-app notices, Web Push and approved email/SMS fallback. Use idempotent event and delivery identifiers, preserve retry attempts and outcomes, and avoid creating duplicate clinical alerts for the same validated event. Failures can route to authorized backup clinicians under an approved workflow. Historical escalation and resolution records retain actor, reason, outcome and server time. Delivery status, acknowledgment, clinical review and resolution are independent. Acknowledgment records receipt or action by an authorized clinician and never establishes clinical resolution.

Push previews, lock screens, email subjects and SMS should contain only a generic prompt to open the authenticated portal. Medical details stay behind the backend access check. Consent, delivery preferences, channel policy, retries, duplicate grouping, staffed coverage, backup assignments, escalation timings and patient safety wording need approval. The product should avoid any guarantee of emergency monitoring or care response.

## Hardware and medical boundaries

The simulation retains ESP32-C3, one uncalibrated raw ADC FSR, ambient BME280 temperature, humidity and environmental pressure, MPU6050 acceleration and angular velocity, and optional battery percentage. Environmental pressure is an ambient reading. Patient diaries, vital signs and clinician-authored records retain their own provenance. Future trend comparison should preserve that provenance. Medical interpretation, validated algorithms, hardware integration, and alert delivery require separate implementation and review. See [Security architecture](SECURITY_ARCHITECTURE.md) and [Telemetry architecture](TELEMETRY_ARCHITECTURE.md).
