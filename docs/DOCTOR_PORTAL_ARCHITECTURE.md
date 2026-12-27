# Doctor Portal architecture

## Dashboard and clinical shell

`/doctor/sign-in` is the clinical entry point. The clinical route group owns the Doctor Portal layout, navigation, access screens and theme control. `/doctor/dashboard` shows authorized fictional previews. The desktop sidebar reflows into a compact grid on tablet and mobile. Patients opens the assigned directory. Monitoring, Alerts, Appointments, Reports, Settings and Profile retain their navigation entries. The existing Patient View route provides the detailed read-only record.

### Patient directory and Phase 08B.1 overview

`/doctor/patients` reads directory entries from the same session workspace as the dashboard. Counts reflect authorized rows before search or filters. Search uses case-insensitive names and reference IDs. Filters combine connectivity, unresolved alert category and cast-record availability. The fixtures have no treatment status. The latest permitted activity or observation determines recent activity. Upcoming follow-up sorting puts unscheduled rows last and uses name and ID to break ties. The table reflows into labelled cards at narrower container widths. Directory and dashboard demo controls share the workspace's loading, empty and error states.

`/doctor/patients/[patientId]` reads a patient-scoped projection after checking the active demo session and care relationship. An identifier with insufficient access and an unknown identifier show the same generic result. Directory and dashboard profile links use internal patient IDs. The workspace adapter checks the current authentication adapter session on every clinical read. Account switching, sign-out, expiry and reset discard the scoped workspace.

The overview uses recorded age, gender, fracture type, cast application date and anatomical location and laterality. Its telemetry, alert and activity details open on demand. A fixed packet is replayed at the mapped patient's recorded observation time and marked stale when older than the simulated engineering interval. Other patients retain their connectivity state and any missing reading. The alert projection preserves authorized recipient and resolution checks, including acknowledged alerts that are still unresolved. The detailed record opens from **View complete patient information**. **More clinical tools** links to medical records, symptom review, clinical notes, treatment management, the clinical timeline, patient-specific appointment history and reports.

| Phase 08 area | Intended capability |
| --- | --- |
| Clinical workspace | Multi-patient dashboard, authorized directory and individual clinical profiles |
| Review | Advanced sensor analysis, medical records, symptom diary and symptom-to-sensor trend comparison |
| Care | Attributed clinical notes, treatment management, clinical timeline, appointments and follow-ups |
| Patient View | Read-only approved patient-facing fields with the clinician's identity and access audit |
| Alerts | Critical clinical notifications, acknowledgment, escalation and documented clinical review |
| Reports | Session snapshots, local PDF and CSV exports, and authorized history |

### Phase 08I reports

The clinical dashboard owns the report service. Patient profiles and related workspaces link to Reports with a fictional patient selector. The comprehensive report supports patient information, fracture and treatment, telemetry, symptoms, finalized notes, alerts and appointments. Five focused reports select the corresponding sensor, symptom, treatment, alert or appointment section. The service projects existing authorized sources into detached tables and series. Regeneration creates a separate reference and timestamp.

The shared next-intl provider localizes clinician navigation, forms, patient projections and report presentation. Locale changes preserve the clinical workspace, draft form values, selected patient and report configuration. Reports translate structured labels and known system statuses at presentation time. Names, authored notes, instructions and attached samples retain their source content. PDFMake embeds browser-shaped Indic lines as images and retains charts and pagination. These lines lack a searchable text layer. CSV uses stable source columns for interoperability.

Reporting dates include both UTC days. Patient details reflect generation time. Treatment uses the latest revision through the period end or the fictional baseline. Notes use encounter dates, observations use recorded times, alerts use creation times and appointments use scheduled starts. Changes and cast events use their own dates. Sensor statistics reuse the analytics window and preserve invalid and missing cells. CSV includes eligible raw readings and history rows. PDF includes summaries, compact charts and paginated records. Only the explicitly issued lab sample is available through the patient's Medical Records.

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

`/doctor/patient-view?patient=<reference>` independently checks `patient-view.read` and the medical, treatment, follow-up, records, diary and telemetry permissions on the Patient View surface. The clinician shell retains the doctor identity while patient-facing navigation links to Home, Monitoring, Battery, Smart Wallet and Profile. Smart Wallet opens permitted demographics, medical history, emergency contact, manual vital signs, detailed cast and treatment, records metadata, diary and follow-ups. The booked appointment and the date on the treatment record retain their separate sources. Device views use the same scoped fixed packet provider as the clinical profile. Missing, previous and unavailable readings retain their distinct labels. A persistent banner identifies the read-only view, and the return link targets the patient's overview heading.

The requesting clinician remains the actor. The patient ID denotes the resource subject, and never becomes a session identity. A dedicated read-only permission and active care relationship are required. The production backend should return an allowlisted projection filtered to the permitted patient-facing fields. Authorize endpoint actions separately and reject all mutations in the read-only surface. Record clinician and patient identifiers separately in the access audit. Exclude patient account settings, credentials and privileged device controls. Never mint a patient session for a clinician or route this view through the patient portal.

## Phase 08C advanced sensor analytics

The Monitoring navigation opens `/doctor/monitoring`. A profile, dashboard row or directory entry can pass an internal fictional patient selector. The selector searches the authorized roster in memory. The clinical workspace checks the current session and patient and telemetry permissions before reading a mapped device's series. Unknown and unauthorized selectors have the same result. The dashboard keeps past appointments distinct from upcoming appointments, and Patient View retains the follow-up date noted in the treatment record as a separate field.

The workspace shows packet state, bounded history, per-axis statistics and an expandable paged raw-data table. The CSV uses the same selected range and series, includes units, UTC timestamps and validity, and uses a generic filename. Clicking export rechecks authorization and creates a local browser download. [Telemetry architecture](TELEMETRY_ARCHITECTURE.md), [Security architecture](SECURITY_ARCHITECTURE.md)

## Phase 08D medical records and symptom review

`/doctor/patients/[patientId]/medical-records` uses the Wallet categories, document search and metadata. Date boundaries are inclusive on the document's recorded calendar date. The native preview dialog shows the existing single-page PDF rendition or bundled JPG/PNG, restores focus on close, and rechecks ownership on download. Bundled files retain their original bytes.

`/doctor/patients/[patientId]/symptoms` reuses the diary fixture generator, symptom categories, date periods and 0–10 scatter chart. Unscored observations stay in the accessible history. The comparison uses the chosen diary period as its exact time window and applies the symptom filter to the observation series. The separate sensor plot reuses Phase 08C packets and keeps gaps. Overlap means at least one observation falls between the first and last valid selected sensor times. This describes temporal coverage, not a clinical inference.

Only Ari Sample owns the bundled records and observations. Other assigned patients have empty review projections. Patient-side edits exist in that patient's current in-memory session. Clinician sessions read the same baseline fixture definitions and do not synchronize patient edits. Real synchronization requires separately authorized backend retrieval.

## Phase 08E clinical notes and treatment management

The patient-scoped `clinical-notes` and `treatment` routes share the clinician workspace session. A note starts as an author-owned draft. Saved edits archive the prior draft version. Finalization and discard require confirmation. Finalized content is immutable, and an author records a correction with a separate, attributed amendment and a reason. Creation, draft update, encounter and finalization times are tracked independently.

Treatment opens on the shared baseline and appends confirmed versions with a required reason. Version checks reject writes from stale editors. Removal estimates are explicit fields separate from actual removal. Clinicians choose and document cast events, with separate event and recorded times. The cast event history does not update plan status. The action history lists actor IDs, resource references, actions and timestamps without copying note content. The service is session-scoped and prepares an event contract for a later timeline.

The Patient Portal and read-only Patient View continue to show baseline fixtures. Changes in the clinician workspace do not synchronize into them. Future patient visibility of clinician notes requires an explicit policy decision.

## Phase 08F clinical timeline

`/doctor/patients/[patientId]/timeline` rechecks the current verified clinician, patient relationship, `timeline.read`, and permissions for each contributing source. The aggregation reads finalized notes and amendments, treatment revisions, manually documented cast events, treatment dates, diary observations, medical record metadata, recipient-authorized alerts and dated follow-ups. Drafts, audit events, duplicated dashboard activity previews and telemetry samples are excluded. The timeline is recomputed on read from existing session and shared sources. IDs combine the patient, source kind and native source reference.

The occurrence may be an exact timestamp, a calendar date with unknown time, or missing. Recorded time is independent and appears only when supplied by the relevant source. For notes, the encounter is the occurrence and finalization is the recorded time. Exact times group and filter by local day. Date-only events preserve the original day and follow known times within that day. Undated events sort last, timestamp ties use stable IDs, and active date filters exclude undated events. Upcoming fixture appointments carry their scheduled status.

Timeline summaries omit note bodies, amendment and revision reasons, cast narratives and document attachments. Source labels distinguish clinician, patient, device and fictional baseline provenance from session scope. Clinician attribution requires an actual source actor reference. Links open the existing authorized clinical workspaces, where the source is available in full.

## Phase 08H appointments and follow-ups

The appointment service extends the existing follow-up fixtures. The doctor calendar, list, detail, profile and dashboard share the active workspace. The patient Wallet, Home and notices use an independent session. Read-only Patient View uses the shared baseline. The treatment review date stays separate from booked time.

Start and end are UTC instants. Forms use local wall time, retain the browser timezone and reject invalid dates, nonfuture starts and reversed intervals. The service checks overlapping confirmed slots for the clinician and patient within authorized data. Adjacent slots are allowed. Requests remain pending. Rescheduling and cancellation requests preserve the confirmed slot until accepted. Declining or withdrawing an amendment restores the booking. Completion and missed status require explicit action. A clinician can flag a follow-up during either action.

Confirmed actions record an immutable revision ID, actor, time, status change, prior slot and reason. Expected versions and submission tokens reject stale or duplicate writes. Timeline entries use the revision references and omit private reasons. Appointment notice reads are independent of alert reads. A future backend needs durable ownership checks, transactional conflict handling, versioned writes, recipient validation and authorized synchronization.

## Clinical alerts and escalation

Phase 08G adds `/doctor/alerts`, the optional patient selector and `/doctor/alerts/[alertId]`. The session service projects the authorized alert history for the center, bell, profile and timeline. The dashboard priority list uses the current fixture set. Two historical resolved examples start read and demonstrate warning and informational notifications. Counts use the full authorized projection. Acknowledged critical alerts remain unresolved until explicitly resolved.

New alerts can be acknowledged, then reviewed. Resolution requires a documented review and a separate reason. An escalation request records the eligible backup, reason and simulated delivery independently of the review phase. Only the first sample patient has an assigned backup. Confirmed actions carry a stable ID, actor, subject, time and before and after phases. The service checks the expected history length and submission token. Timeline events omit the private discussion. Patient notices use the patient treatment baseline and shared device presentation.

The diagram below describes a possible future backend. Integration requires approved clinical algorithms, escalation policy, availability and backup assignment, notification delivery retries, background processing, deduplication and durable audit history. The demo records delivery locally.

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
