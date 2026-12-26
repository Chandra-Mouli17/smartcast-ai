# Doctor Portal architecture

## Phase 07D demo and Phase 08 capability contract

`/doctor/sign-in` is the clinical entry point. The clinical route group owns the Doctor Portal layout, navigation, access screens and theme control. `/doctor/dashboard` is a minimal placeholder. `/doctor/patient-view` shows only the identity fields of an assigned fictional patient after the relationship check. Both retain the active clinician identity. Clinical tools, patient mutations, general patient discovery and real notifications are future features.

| Phase 08 area | Intended capability |
| --- | --- |
| Clinical workspace | Multi-patient dashboard, authorized directory and individual clinical profiles |
| Review | Advanced sensor analysis, medical records, symptom diary and symptom-to-sensor trend comparison |
| Care | Attributed clinical notes, treatment management, clinical timeline, appointments and follow-ups |
| Patient View | Read-only approved patient-facing fields with the clinician's identity and access audit |
| Alerts | Critical clinical notifications, acknowledgment, escalation and documented clinical review |
| Reports | Scoped clinical report generation, with audit and private document handling |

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
