# Development progress

## Professional interface review · 29 December 2026

The feature branch starts from the connected workspace checkpoint. The patient and doctor previews use fictional records and simulated telemetry. Sign In opens the connected workspace when enabled. Preview accounts, the public Explore Demo route and the seven Wallet modules remain available. The five catalogs use the approved language order. The interface translates labels and tab titles while preserving clinical text, identifiers and document names.

Scenario selectors and the diagnostic navigation require a development server with `NEXT_PUBLIC_SMARTCAST_DIAGNOSTICS=true`. Restart the server after setting this flag. The production build excludes these controls. The idle Next.js indicator is disabled. The existing ECG icon serves both favicon paths.

### Verification

- TypeScript, ESLint, 135 Node tests and the production build passed. The connected local production server passed all 63 smoke checks, including both record entry points and the custom 404. The design system returned 404 in production.
- All 19 Chrome suites passed on the development server. The multilingual suite covered 1,125 layouts. The local production audit captured 140 screenshots across 38 screens. A separate check covered 60 connected sign-in layouts and localized tab titles. The review included both themes, five languages, phone, tablet and desktop layouts, keyboard access, portal boundaries and PDF exports in each language.
- The initial checks caught title mismatches, mobile header wrapping, a clipped report selector and missing notification and read-only labels. The final check verified localized tab titles after hydration and navigation.
- Connected sign-in screens were checked without using hosted credentials. Hosted account provisioning, hardware, clinical validation and qualified translation review remain separate work. The existing provisioning script changes are outside this branch’s commits.

## Phase 10A–10E — Connected fictional demo

The backend checkpoint extends Phase 09 (`5d20cd2`). The connected portals are opt-in at `/patient/records` and `/doctor/records`. The two sign-in pages link to them when `SMARTCAST_CONNECTED=true`. The default build serves the public simulation. See [operator setup and interview walkthrough](CONNECTED_DEMO.md).

The Mumbai SmartCast-AI project matched the configured URL and publishable key. The CLI reported an empty application schema before migration. Five reviewed migrations were applied after local PostgreSQL tests and dry runs. Local and remote migration histories match. All five application tables have RLS. Anonymous users lack read grants and authenticated users lack direct update grants. The private bucket holds only scoped documents. The application uses the Supabase SDK and a publishable key. Operator-only provisioning uses the Auth administration API and a separate CLI session.

The connected patient workspace persists all seven Wallet areas. Clinicians can review assigned records, write treatment revisions, finalize notes, respond to appointments, manage fictional alerts and export authorized reports. Recipient notification reads are independent of clinical transitions. The final migration checks current Auth sessions and verified doctor factors, including after logout.

### Verification on 28 December 2026

- TypeScript and ESLint passed. All 135 Node tests passed, including seven PostgreSQL policy and workflow tests and a connected report test. A clean copy of the staged source built 38/38 static pages with the default configuration. Next.js warned about a parent lockfile outside the temporary build directory. The production server returned 404 for `/design-system`.
- Smoke passed 63/63 on development with connected mode enabled and 63/63 on the local default production build. Both runs included custom 404, connected entry points and cross-origin checks.
- All 19 development Chrome suites passed. The multilingual suite covered 1,125 layouts. A separate connected sign-in run checked 60 layouts across the five languages, two themes, two portals and three viewport widths. Reviewed patient and doctor screenshots, the two-page connected PDF and representative pages from all five language exports.
- A hosted Chrome run with temporary fictional accounts verified patient login, doctor TOTP, role escalation denial, patient isolation, record persistence, appointment acceptance, treatment, finalized and draft notes, private byte-for-byte document retrieval, notification reads, alert transitions, PDF export, assignment revocation, logout and rejected cookie replay. Temporary accounts, objects and records were removed. The initial run exposed a localhost origin mismatch and a notification label issue. Both were corrected and retested.
- The interview account pair still requires operator enrollment. The connected workflow was tested on the local development server against hosted Supabase. No production deployment was requested or performed. The connected workspace has limited editing and report options. Physical devices, clinical validity and professional translation review remain outside this demonstration.

## Phase 09 — Multilingual support and frontend finalization

The public preview and both demo portals share a next-intl provider. The language order is English, Malayalam (മലയാളം), Tamil (தமிழ்), Hindi (हिन्दी), Telugu (తెలుగు). Each of the five local JSON catalogs contains 1,547 keys. The root provider applies the document language, falls back to English for unsupported codes and restores `smartcast.language` after reload. A blocked storage operation leaves the preference in memory. The session, telemetry provider and form controls stay mounted on language changes.

The four locally bundled Noto Sans families use regular and semibold weights and SIL Open Font License 1.1. Inter provides Latin text. The interface uses locale-aware dates and local time after hydration. Report boundaries and exports use UTC. The two portals share no mutable clinical data. Language selection never changes a role, permission or patient relationship.

Interface copy covers the landing page, authentication, device views, seven Wallet modules, clinical workspaces and reports. Brand names, device identifiers, measurement units, personal names, fictional sample documents and authored clinical content retain their original form. Translated labels are for demonstration. Qualified language and clinical review is required before healthcare use.

PDFMake produces searchable text for ordinary English reports. Browser-shaped lines embedded as images preserve Indic script rendering and allow pagination. The localized lines have limited search, selection and screen-reader support. Charts and missing readings are preserved. CSV keeps the existing source schema and formula protection. Report permissions are checked again after rendering.

### Verification

Catalog checks cover key parity, duplicates, placeholders, message formatting, native script and distinct translations. Additional tests cover the ordered locales, fallback, interpolation, UTC formatting, unchanged permissions and authored text that matches a system label. TypeScript, ESLint, 127 unit tests and the 35-page production build passed. Both builds passed all 62 smoke checks. The production design system returned 404.

Chrome tested 1,125 layouts across five languages, both themes and seven widths from 360 to 1,920 pixels, including enlarged text. Checks covered keyboard selection, native fonts, retained values and clinical drafts, monitoring, report configuration, access denial, session expiry, storage and local network privacy. Reviewed 195 images, including every page of the five four-page recovery reports. Corrected chart resizing, header overflow, an overlapping cast illustration, untranslated workflow labels and report status text. The Home layout test now checks that the artwork cannot cover the text.

Browser testing used simulated viewports and a fictional session. Physical devices, other browser engines, assistive technology and professional translation accuracy remain unverified. Clinical algorithms, real device connections, authentication, secure delivery and persistent patient data require separate implementation.

## Phase 08I — Reports & Doctor Portal Integration

The Reports Center at `/doctor/reports` generates six types of fictional clinical snapshots from the existing authorized services. Clinicians can select an assigned patient, inclusive UTC dates and sections, then preview, reopen or export a report. Profile, analytics, symptom, care, timeline, alert and appointment workspaces preserve patient context. Settings offers appearance controls and Profile shows the demo clinician. The patient Wallet retains seven modules and the existing fictional lab report is explicitly issued to its owner.

PDFMake 0.3.16 and its TypeScript definitions support local PDF generation, embedded fonts, charts and pagination. CSV uses the analytics encoder with units, empty cells and formula protection. The service rechecks access before downloads and keeps generated content in memory. Production sharing, persistence, access logs and secure delivery require a backend.

### Verification

TypeScript, ESLint, 122 unit tests and the production build passed. Both servers passed 62 smoke tests, including the custom 404. The production design system route returned 404. All 17 previous development browser suites passed. The reports suite passed in development and production across seven widths in both themes, System theme, 200% text, keyboard focus, validation, exports, access, expiry, account changes and storage checks. Separate sign-out and reset checks cleared history.

Reviewed 24 report and portal screenshots and four rendered PDF pages. The first PDF clipped wide tables. Labeled fields now preserve alert and appointment columns. A three-page stress test retained 540 fictional observations and the final amendment within page bounds. The production appointment suite initially caught a stylesheet preload warning. Moving report styles to the clinical layout and disabling report prefetch resolved it on rerun.

## Phase 08H — Appointments & Follow-ups

The Doctor Portal now includes calendar, daily agenda, list, filters, patient-specific history and appointment details. Confirmed bookings support rescheduling, cancellation, completion and missed outcomes. The patient Smart Wallet supports requests, withdrawal, rescheduling and cancellation requests. A requested change retains the booked time until accepted. Completing an appointment leaves clinical documentation and treatment independent.

The dashboard and profile use the clinician schedule. Home and Wallet use the patient's own session. Patient View reads the fictional baseline. Clinical timeline entries and appointment notices use source references and omit private discussions. Appointment read markers stay separate from clinical alerts. The two portal sessions require a future backend for synchronization.

### Verification

TypeScript, ESLint, all 114 unit tests and the production build passed. Both local servers passed all 62 smoke tests, including the custom 404. The production design system route returned 404. The appointment suite passed on both servers, covering 42 responsive layouts, System theme, enlarged text, booking conflicts, request transitions, read-only access, session isolation and browser privacy. The security suite passed 84 layouts and access checks. Reviewed all 33 refreshed appointment screenshots in both themes, including the mobile navigation, error states and confirmation dialog.

All 17 development browser suites passed. Clinical review initially reported horizontal overflow at 360px with 200% text. The pain chart retained its previous width during resizing. Moving the chart styles into the shared component contained the chart on both portals. Clinical review passed again in development and production. The symptom diary and timeline with Patient View passed on rerun.

## Phase 08G — Critical alerts, notifications and escalation

The doctor Alert Center supports search, priority sorting, date, status, severity and patient filters, and patient-specific history. Alert details show scoped telemetry context, delivery history and confirmed clinical actions. A recorded review and a resolution reason are required before resolution. Escalation is a separate simulated action with a verified backup assignment for the first fictional patient. Notification reads stay independent of acknowledgment, review and resolution. Dashboard, profile and timeline use the same session service.

Patient notifications show monitoring, connection, battery and permitted treatment reminders from the fictional baseline. They carry no clinician discussion. Clinical actions and read markers stay in memory. The demo provides no emergency response or external delivery. Production needs approved escalation policy, clinician availability, backup assignment, authorized delivery, retries, deduplication, background jobs, durable audit and separately validated clinical algorithms.

### Verification

TypeScript and ESLint passed. All 108 unit tests passed, including six new alert and patient notification tests. Production generated 34/34 static pages. Smoke passed 58/58 in both builds. Chrome passed 14/14 layouts each for the Alert Center, detail, notification panel and patient notices in each build. The matrix covered Light and Dark at 360, 390, 430, 768, 1280, 1366 and 1920px, System theme, enlarged clinician layouts, keyboard focus, clinical transitions, unauthorized access, session cleanup and privacy.

The responsive check caught a nested patient shell on alert detail routes. The route matcher now keeps these pages in the clinician shell, with dedicated regression checks. The dashboard test now expects the Alert Center, and the timeline test checks authorship within the finalized note. All 15 existing development browser suites and 14 applicable production suites passed after reruns. The development-only design system returned 404 in production. All 29 screenshots in `artifacts/phase-08g/` were visually reviewed and excluded from Git.

Physical devices, other browser engines, assistive technology, clinical validity and real delivery remain unverified. The public website responded before implementation. Private Vercel settings were unavailable. The repository uses Node 24 through its package engine range.

## Phase 08F — Clinical Timeline and Read-only Patient View

The patient profile links to a timeline that groups authorized clinical events from finalized notes, amendments, treatment revisions, cast documentation, patient diary observations, record metadata, existing alert fixtures, treatment baseline dates and scheduled follow-ups. Stable source-derived IDs keep repeated navigation free of duplicates. Occurrence and recording times retain their source precision. Date-only and undated events remain distinct, and summary details keep note bodies, audit metadata and document attachments in their respective workspaces.

Patient View extends the existing selector and generic access gate. It keeps the doctor signed in and shows a persistent read-only banner, patient-facing Home, Monitoring, Battery, Smart Wallet and Profile, and permitted medical information, vital signs, treatment, record metadata, diary and follow-up sections. The projection uses authorized baseline fixtures and the existing scoped telemetry provider. Clinical session changes are visible in the timeline and stay out of the patient-facing baseline.

Real backend integration requires independently enforced source permissions, relationship and ownership checks, database RLS, durable event attribution and a governed patient visibility policy. Physical hardware, physical mobile devices, other browser engines, assistive technology, accessibility conformance and medical validation remain unverified.

### Verification

The starting checkpoint was `9ab2686` on local and remote `main`. Both Phase 08E test files were committed and the baseline smoke suite passed 50/50. Phase 08F added four generic access-gate smoke checks and five unit tests for source aggregation, ordering, filtering, session workflows, Patient View permissions and cleanup.

TypeScript and ESLint passed, all 102 unit tests passed, and production generated 34/34 static pages. Smoke passed 54/54 in development and production. Chrome passed 14/14 Timeline and 14/14 Patient View layouts per build in Light and Dark at 360, 390, 430, 768, 1280, 1366 and 1920px. It also checked System theme, 200% text, keyboard focus, clearance, source navigation, session updates, authorization, storage and outgoing request privacy.

All 14 existing development browser suites and all 13 applicable production browser suites passed, including the Phase 08E treatment suite. A development-only CSS preload warning and a separate analytics timing failure cleared on rerun. The development-only design system passed 112/112 layouts and the production route returned 404. The production Phase 08F suite captured 29 ignored screenshots in `artifacts/phase-08f/`. Representative mobile and desktop views, action states and Patient View sections were visually reviewed.

## Phase 08E — Clinical Notes & Treatment Management

The patient profile links to `/doctor/patients/[patientId]/clinical-notes` and `/doctor/patients/[patientId]/treatment`. Clinical notes support structured author-entered fields, search and category and status filters. Saved draft edits preserve previous versions. Finalization and discard require confirmation. Corrections are separately attributed amendments and retain the finalized original.

Treatment uses the existing fictional baseline and appends confirmed revisions with a reason and prior-version check. The estimated removal date is an explicit optional field. Cast events have an intentional type selection, an event time and a separate recorded time. Recording a cast event leaves treatment status and the plan alone.

Each read and action uses the active adapter identity and patient-scoped authorization. Author checks protect drafts and amendments. The in-memory action history records patient and resource references, actor, action and time. It carries no clinical text. Clinician names shown in action history come from the demo account reference. Draft editors protect the ordinary portal link, editor-close and document-unload paths. Expiry, sign-out, account replacement and reset discard clinician-session content.

Patient Wallet and read-only Patient View retain the shared baseline. Real synchronization and patient access to clinician notes require separately defined policy and server implementation. Production would need identity and relationship enforcement, database RLS, concurrency-safe versioning and durable audit records. Hardware, physical mobile devices, other browser engines, assistive technology, accessibility conformance and medical validation remain unverified.

### Verification

TypeScript and ESLint passed, all 97 unit tests passed, and the production build generated 34/34 static pages. Seven unit tests cover the clinical care service, including stale revisions, author and patient isolation, and session cleanup. Smoke passed 50/50 in development and production.

The dedicated Chrome suite passed 14/14 layouts each for Clinical Notes and Treatment Management on both builds at 360, 390, 430, 768, 1280, 1366 and 1920px in Light and Dark. It also passed System theme, 200% text, keyboard and focus checks, full note and treatment workflows, direct-route denial, session cleanup, browser storage checks and outgoing request checks. Selecting Cast reviewed saved that exact event type without changing the treatment plan.

Landing, authentication, device, monitoring, Wallet, Medical Records, Symptom Diary, portal security, Doctor Dashboard, Patient Directory, Advanced Sensor Analytics and Clinical Review passed in development and production. The development-only design system passed 112/112 layouts and returned 404 in production. The production browser run captured 29 ignored screenshots in `artifacts/phase-08e/`. Representative layouts, workflows and state screens were visually reviewed.

## Phase 08D — Medical Records and Symptom Review

Patient profiles link to read-only medical records and symptom review. The records view uses the existing document taxonomy and bundled samples, with case-insensitive search, inclusive document-date filters, previews, and local downloads. The symptom view uses the shared diary fixtures and pain scatter chart. It distinguishes zero, missing scores and explicitly absent symptoms. A collapsible comparison shows Phase 08C telemetry in the selected diary window on a separate scale, preserving gaps and identifying unavailable history and lack of temporal overlap.

The review service checks the current clinician, care relationship and applicable patient/resource permissions. Document preview and download repeat the patient-scoped lookup. Sensor comparison also requires telemetry access. The bundled PDF preview uses the existing page image. Bundled assets remain public fictional samples. Only Ari Sample has baseline records and observations. Patient edits remain scoped to the patient session and do not appear in independent clinician sessions.

The frontend does not provide production authorization. Real records require backend identity, resource ownership checks, database RLS, audit logging and private document delivery. Physical hardware and mobile devices, other browser engines, assistive technology, accessibility conformance and medical validation remain unverified.

### Verification

TypeScript, ESLint and the production build passed. All 90 unit tests passed, including five new tests for review authorization, document ownership, fixture isolation, date boundaries and sensor alignment. Smoke passed 44/44 in development and production. The dedicated review suite passed 14/14 records layouts and 14/14 symptom layouts per build in Chrome, across 360, 390, 430, 768, 1280, 1366 and 1920px. It also checked System theme, 200% text, focus and modal keyboard behavior, record previews and byte-for-byte PDF download, no overlap, denial, session expiry and client request and storage privacy.

Landing, authentication, device, Patient Monitoring, Wallet, Medical Records, Symptom Diary, portal security, Doctor Dashboard, Patient Directory and Advanced Sensor Analytics passed against both builds. The development-only design system passed 112/112 layouts. Captured 22 ignored production screenshots in `artifacts/phase-08d/` and visually reviewed representative views.

## Phase 08C — Advanced Sensor Analytics

The Doctor Portal Monitoring destination now has a searchable assigned-patient selector and a detailed historical workspace. Dashboard, directory and profile entry points can select a patient by fictional reference. The workspace supplies sensor and time-range controls, responsive Recharts lines with separate motion-axis series, statistics, quality and technical details, a paged raw-data table and local CSV. Past appointments are distinct from upcoming follow-ups, and disconnected Patient Monitoring labels the retained packet as the last received reading.

Clinical authorization is applied before selecting a device or formatting its data. The same scoped rows drive statistical calculations, chart gaps, table values and CSV. Export rechecks clinician and relationship access, keeps UTC timestamps, labels units and sample validity, and uses a filename and contents without patient or device identifiers. Navigation carries only a fictional patient selector. Search, filters and analytic results stay in memory.

The seven-day fixed recording ends at the authorized observation time. Offline, unknown and unassigned fixtures retain their available information without generated replacement packets. Missing values and invalid samples are counted separately. Zero is valid. Per-series statistics use finite valid values, with sample standard deviation unavailable below two samples. Freshness uses the shared 15-second engineering display interval. Movement and pressure classification, orientation, calibration and clinical alert evaluation still require confirmed hardware and validated algorithms.

Access control remains a frontend simulation. Physical hardware and mobile devices, non-Chromium browsers, assistive technology, accessibility conformance and medical validation remain unverified.

### Verification

Ran on Windows with Node 24.14.0, npm 11.9.0 and Chrome 159.0.8154.113. TypeScript, ESLint, all 85 unit tests including eight new analytics tests, and the production build passed. The build generated 34 static pages.

| Check | Development | Production |
| --- | --- | --- |
| Smoke routes and custom 404 | 38/38 | 38/38 |
| Doctor analytics | 14/14 layouts and workflow checks | 14/14 layouts and workflow checks |
| Doctor dashboard and notifications | 14/14 layouts each | 14/14 layouts each |
| Directory, clinical overview, Patient View | 14/14 layouts each | 14/14 layouts each |
| Portal security | 84/84 layouts and access workflows | 84/84 layouts and access workflows |
| Patient Monitoring | 14/14 layouts and 16 chart selections | 14/14 layouts and 16 chart selections |
| Device, authentication, landing, Wallet, medical records, symptom diary | All passed | All passed |
| Design system | 112/112 layouts and interaction checks | Development-only gallery |

Analytics layout checks covered 360, 390, 430, 768, 1280, 1366 and 1920px in Light and Dark, 200% text at 360px and 1366px, System theme, keyboard operation, responsive chart sizing and focus restoration on retry. Browser workflows checked patient-specific links, tooltips, raw data pagination, valid and invalid ranges, local CSV, denial and session replacement. Moving the styles to the clinical layout resolved a production-only stylesheet preload warning. The final analytics and directory browser runs passed their existing warning and error checks.

Visually reviewed representative production captures from the 24 Git-ignored screenshots in `artifacts/phase-08c/`. They cover analytics layouts, the selector, all sensor charts, statistics, telemetry quality, custom range, raw rows and degraded or denied states.

## Phase 08B.1 — Doctor and Patient Portal Refinement

The Doctor Portal keeps its four assigned fictional patients, authorization policy, dashboard, directory and navigation. Directory filters and sorting open on demand. Individual overviews lead with recorded demographics, fracture and cast information, device state and freshness, unresolved alerts and scheduled follow-up. Device readings, alerts, activity and future clinical tools are available through expandable sections.

The existing Patient View independently authorizes a read-only projection of personal and medical details, emergency contact, manual vital signs and cast and treatment. It retains the clinician identity, preserves existing missing-data labels, and returns keyboard focus to the overview. Clinical details and search terms stay in memory. URLs carry only an internal fictional patient selector. Unknown and unauthorized subjects get the same denial. Real-record access requires server authorization, relationship checks, database RLS and audit logging.

Patient Monitoring retains its shared live simulation and charts. It shows one uncalibrated FSR, MPU6050 three-axis acceleration and angular velocity, and BME280 environmental temperature and relative humidity. Environmental air pressure and precise timestamps remain in technical details. The existing Symptom Diary opens through **Report symptoms** and keeps entries in the demo session. Movement and pressure classification and orientation estimation are unavailable pending validated algorithms.

Fixed patient telemetry now uses 26 December 2026. The Doctor Portal replays the authorized fixture at its session-relative recorded observation time and labels retained samples using a 15-second engineering display interval. Connection, packet age and availability are separate. Offline and unassigned fixtures receive no synthetic replacement for missing packets. The single FSR is the current assumption pending final hardware confirmation.

Physical hardware, physical mobile devices, other browser engines, assistive technology, accessibility conformance and medical validation remain unverified. Phase 08C, Advanced Sensor Analytics, remains the next phase.

### Verification

Checked on Windows with Node 24.14.0, npm 11.9.0 and Chrome 159.0.8154.113. `npm run verify` passed strict TypeScript, ESLint with zero warnings, all 77 unit tests and the production build with 34 generated static pages. Four focused tests were added, and the clinical session and isolation assertions were extended.

| Check | Development | Production |
| --- | --- | --- |
| Smoke routes and custom 404 | 38/38 | 38/38 |
| Patient directory, overview and detailed Patient View | 14/14 layouts each and workflow checks | 14/14 layouts each and workflow checks |
| Monitoring | 14/14 layouts and 16 chart selections | 14/14 layouts and 16 chart selections |
| Doctor Dashboard and notification panel | 14/14 layouts each | 14/14 layouts each |
| Portal security | 84/84 layouts and workflow checks | 84/84 layouts and workflow checks |
| Design system gallery | 112/112 layouts and interaction checks | Development-only gallery |
| Wallet, symptom diary, medical records, device, authentication and landing | All suites passed | All suites passed |

The portal suites covered 360, 390, 430, 768, 1280, 1366 and 1920px in Light and Dark, System theme, keyboard operation, 200% text and mobile clearance. Checks included equivalent unauthorized responses, clinician identity, account switching, session expiry while viewing the detailed record, clinical storage and request boundaries, and the Monitoring link to the existing diary. The development run identified a focus issue on return from the detailed view. Explicit focus restoration passed on both builds.

Captured 41 screenshots in the ignored `artifacts/phase-08b1/` folder and visually reviewed representative production captures, including desktop and mobile overviews, the directory, authorized and denied Patient View, and Monitoring in Light and Dark with unavailable classifications, symptoms entry point and stale telemetry.

## Phase 08B — Patient Directory and Clinical Profiles

`/doctor/patients` now lists authorized patients with case-insensitive name and reference search, device and unresolved alert filters, a cast-record filter, and sorting by name, recent activity or upcoming follow-up. Result counts use the authorized dataset. The clinical layout shows a table or compact labelled cards according to available width. Directory and dashboard demo controls share the simulated workspace state and retry restores the last working scenario.

Recent patient links on the dashboard open `/doctor/patients/[patientId]`. The profile contains read-only identity, medical history, emergency contact, manually recorded vital signs, cast and treatment information, follow-ups, recent activity, a fixed sensor summary and patient-specific unresolved alerts. The assigned-sample Patient View is still available from the dashboard. The existing fixtures contain no treatment status or treatment instructions. Profiles display those fields as missing. Patients without an available sample show connectivity and missing readings.

The workspace verifies the current demo session and checks the care relationship and resource permissions before returning clinical data. Unknown and inaccessible profile routes show the same denial. Direct requests without a demo session return the generic sign-in gate. Clinical metadata stays in memory. Profile navigation uses the internal fictional patient ID in the same-origin URL. Real-record access requires server authorization, resource ownership checks, database RLS and an audit trail.

Records and symptoms, full clinical timeline, treatment editing and alert workflows remain future phases. The telemetry and clinical information are fictional. Physical hardware and physical phones and tablets, browser engines other than Chrome's Chromium, assistive technology, accessibility conformance, medical accuracy and clinical safety remain unverified.

### Verification

Tests ran on Windows with Node 24.14.0, npm 11.9.0 and Chrome 159.0.8154.113. Browser checks used local development and production builds. The design system gallery and its suite run in development.

| Check | Development | Production |
| --- | --- | --- |
| Smoke routes and custom 404 | 38/38 | 38/38 |
| Patient directory and clinical profiles | 14/14 directory and 14/14 profile layouts, plus workflow and privacy checks | 14/14 directory and 14/14 profile layouts, plus workflow and privacy checks |
| Doctor Dashboard and notification panel | 14/14 each | 14/14 each |
| Portal security | 84/84 layouts and authorization workflows | 84/84 layouts and authorization workflows |
| Design system | 112/112 layouts and interaction checks | Development-only gallery |
| Landing, authentication, device, monitoring, Wallet, medical records and symptom diary | All suites passed | All suites passed |

`npm run verify` passed TypeScript, ESLint with zero warnings, 73 unit tests including six Phase 08B tests, and the Next.js production build with 34 static pages generated. The dynamic profile remained a request-time route.

The dedicated suite checked 360, 390, 430, 768, 1280, 1366 and 1920px in Light and Dark, and 200% text at 360px and 1366px. It also checked System theme, keyboard focus, mobile navigation clearance, direct URL denial, session expiry and switching, and clinical data exclusions from storage and request payloads. The production run caught a legacy Patient View prefetch, which was disabled. The rerun passed without browser warnings or errors.

Visually reviewed 18 production screenshots in the Git-ignored `artifacts/phase-08b/` directory. They cover desktop, mobile and tablet, filtered results and no matches, the clinical profile and its sections, empty data, error and retry, and unauthorized access.

Next phase: Phase 08C — Advanced Sensor Analytics.

## Phase 08A — Doctor Portal Foundation and Clinical Dashboard

The Doctor Portal now provides an independent responsive clinical
workspace with desktop sidebar navigation, mobile navigation,
doctor identity, theme controls, notification previews and sign-out.

The clinical dashboard includes:

- Assigned patient counts.
- Active connected device counts.
- Unresolved critical alert counts.
- Today's follow-up counts.
- Priority clinical and technical alerts.
- Recent assigned patients.
- Upcoming follow-ups.
- Device connectivity summaries.
- Recent clinical activity.
- Loading, empty, error and retry states.

Dashboard data is derived from authorized fictional fixtures.
The existing deny-by-default authorization policy is applied
before calculating metrics or returning clinical information.

Notification read state is independent of acknowledgment,
clinical review, escalation and resolution.

Clinical navigation routes are established for future phases.
Unimplemented clinical modules remain previews or placeholders.

The Patient Portal and its existing navigation remain unchanged.

### Verification on 26 December 2026

| Check | Result |
| --- | --- |
| TypeScript | Passed |
| ESLint | Passed with zero warnings |
| Unit tests | 67/67, including six new dashboard tests |
| Production build | 34/34 pages generated |
| Production smoke tests | 35/35 |
| Doctor Dashboard layouts | 14/14 |
| Notification panel layouts | 14/14 |
| Portal security layouts | 84/84 |
| Design-system regression | 112/112 |
| Landing page regression | 10/10 |
| Authentication regression | 100/100 |
| Device management regression | 28/28 |
| Monitoring regression | 14/14 layouts and 16/16 chart selections |
| Smart Wallet regression | 70/70 |
| Medical Records regression | 56/56 |
| Symptom Diary regression | 56/56 |

Browser verification covered seven viewport widths in Light
and Dark themes, keyboard interaction, focus restoration,
200% text enlargement, account switching, authorization,
notification isolation, retry and demo privacy.

Twelve screenshots are stored locally outside Git in
`artifacts/phase-08a/`. All twelve received a visual review.

Potential future refinements include more compact mobile
navigation, improved narrow-screen patient table wrapping,
device status indicators and notification prioritization.

Physical devices, other browser engines, assistive technology
and full accessibility conformance remain unverified.

All clinical information, access controls and notifications
remain simulated. No real backend, authentication provider,
medical algorithm, hardware integration or external
notification delivery was introduced.

The master handover remains unchanged.

Next phase: Phase 08B — Patient Directory and Clinical Profiles.



## Phase 07D — Security Architecture and Portal Separation

Patient and doctor sign-in have distinct entry routes. The clinical route group owns its navigation, access screens and a minimal verified-doctor placeholder. The Patient Portal preserves the public fictional preview and five-item navigation. Clinical accounts cannot use the Patient Portal as a patient.

The mock identity adapter issues one demo session at a time. Switching accounts, signing out, expiring or resetting replaces the medical and telemetry service instances. A doctor application remains pending. Deny-by-default policy covers role permissions, account status, doctor verification, resource ownership and active care relationships. The read-only Patient View shows only the assigned fictional patient's identity projection, while retaining the clinician account. Alert types model delivery, acknowledgment, clinical review, escalation and resolution without sending notifications.

The production browser run identified an unused dashboard CSS preload from the sign-in page. The Explore link now loads the route styles on navigation. Browser tests still assert that the new security flow emits no errors or warnings.

### Verification on 26 December 2026

| Check | Result |
| --- | --- |
| Strict TypeScript, ESLint and production build | Passed, zero lint warnings and 27/27 pages generated |
| Unit tests | 61/61 passed, including 10 new portal access tests |
| Route smoke tests | 28/28 per build, including direct clinical routes and the custom 404 |
| Security architecture browser suite | 84/84 layouts per build with no browser warnings or errors |
| Design-system browser regression | 112/112 development layouts |
| Landing, authentication and device browser regressions | 10/10, 100/100 and 28/28 layouts per build |
| Monitoring browser regression | 14/14 layouts and 16/16 chart selections per build |
| Wallet, Medical Records and Symptom Diary | 70/70, 56/56 and 56/56 layouts per build |

Chrome tested 360, 390, 430, 768, 1280, 1366 and 1920 pixels in Light and Dark. Checks exercised keyboard focus, touch targets, 200% text enlargement and horizontal overflow. The security suite verified direct access, assigned and unassigned patients, pending and revoked links, verified, pending and suspended accounts, expiry, sign-out, reset and account switching. It verified that temporary diary data stayed within its session and did not appear in persistence or outgoing requests.

Twenty-four production captures are in `artifacts/phase-07d/`, excluded from Git. Browser verification used desktop Chrome and simulated viewport sizes. Other browser engines, physical devices, assistive technology and full accessibility conformance remain unverified.

Simulated access controls do not establish production security. See [Security architecture](SECURITY_ARCHITECTURE.md) and [Doctor Portal architecture](DOCTOR_PORTAL_ARCHITECTURE.md) for the proposed backend and unresolved decisions.

## Phase 07C — Symptom Diary and Wallet Integration

[Symptom diary](http://127.0.0.1:3000/patient/wallet/symptom-diary) is the final Wallet navigation entry. The diary supports optional pain scores, multiple symptoms, explicit absence of symptoms, notes, and local observation times. History offers 7-day, 30-day and all-entry views with edit and confirmed deletion. The chart shows recorded scores as individual points from 0 to 10, with a chronological data table that marks unscored observations.

The session-scoped service is independent of the device, vitals and document services. Changes clear on sign-out, reset or reload. See [Smart Wallet architecture](SMART_WALLET_ARCHITECTURE.md#phase-07c-symptom-diary) for validation, history, privacy and future clinician access.

A rapid production viewport change exposed temporary overflow before the chart resized. The chart panel now clips overflow during that transition. Browser checks still verify that the final SVG fits the panel and that the page has no horizontal overflow. The separate Monitoring regression now reads chart samples and the latest timestamp in one browser operation. This preserves the exact comparison when a live update occurs.

### Verification on 26 December 2026

| Check | Result |
| --- | --- |
| Strict TypeScript, ESLint, unit tests and build | Passed, zero lint warnings, 51/51 unit tests including 10 diary tests, 24/24 pages generated |
| Route smoke tests | 25/25 per build |
| Design-system browser regression | 112/112 development layouts |
| Landing, authentication and device browser regressions | 10/10, 100/100 and 28/28 layouts per build |
| Monitoring browser regression | 14/14 layouts and 16/16 chart choices per build |
| Wallet and Medical Records regression | 70/70 Wallet and 56/56 Medical Records layouts per build |
| Symptom Diary browser suite | 56/56 layouts per build across Wallet overview, diary, entry details and add form. History, chart, form validation, keyboard score, edits, deletion, demo states, session lifecycle and privacy passed. |

Chrome covered 360, 390, 430, 768, 1280, 1366 and 1920 pixels in Light and Dark. The diary verified 200% text enlargement, focus restoration, dialog keyboard operation, visible focus, mobile clearance and System theme persistence. The final diary runs had no browser errors or warnings. The tests checked browser storage during active edits and after resets. Requests stayed on the local origin and did not carry symptom metadata.

Fifteen production screenshots are stored outside Git in `artifacts/phase-07c/`. Physical devices, other browser engines, assistive technology and full accessibility conformance remain unverified.

## Phase 07B — Medical Records and Document Management

Smart Wallet links to [Medical records](http://127.0.0.1:3000/patient/wallet/medical-records). The list has five fictional defaults, five categories, case-insensitive search and newest-first sorting. Patient-added records support metadata editing and confirmed removal. The add workflow uses fixed bundled samples with simulated progress, cancellation and retry. Clinician-issued examples are read-only. The original master handover is preserved.

The restored PDF had Windows line-ending conversion that shifted its cross-reference table. The original bytes were recovered and a strict parse verified the cross-reference table without repair. The rendered page matches the bundled preview, the JPG and PNG decode successfully, and the staged asset hashes match the working files. Binary attributes now protect the samples from Git line-ending conversion.

The first production browser run reported unused device CSS preloads on the Wallet flow. Device links inside Wallet now fetch their route styles on navigation. The browser assertions continue to fail on console warnings and errors.

### Verification on 26 December 2026

| Check | Result |
| --- | --- |
| Strict TypeScript, ESLint, unit tests and build | Passed, zero lint warnings, 41/41 unit tests including 12 medical-record tests, 23/23 pages generated |
| Route smoke tests | 24/24 per build |
| Design-system browser regression | 112/112 development layouts |
| Landing, authentication and device browser regressions | 10/10, 100/100 and 28/28 layouts per build |
| Monitoring browser regression | 14/14 layouts and 16/16 chart choices per build |
| Phase 07A Wallet regression | 70/70 layouts per build |
| Medical Records browser suite | 56/56 layouts per build across Wallet overview, records list, detail and add form. Search, all five filters, previews, downloads, upload progress, cancellation, retry, edit, removal confirmation, default protections and session lifecycle passed. |

Chrome tested 360, 390, 430, 768, 1280, 1366 and 1920 pixels in Light and Dark. Checks included 200% text enlargement, focus restoration, dialog keyboard behaviour, touch target heights, mobile bottom navigation clearance, visible focus and persisted System theme. Final Medical Records runs reported no browser errors or warnings. Downloads matched the bundled assets byte for byte. Storage checks during and after an active demo found only allowed appearance or language preferences. HTTP requests stayed on the local origin, used GET and contained no entered document metadata.

Sixteen production screenshots are stored in `artifacts/phase-07b/` outside Git. Physical devices, other browser engines, assistive technology and full accessibility conformance remain unverified.

See [Smart Wallet architecture](SMART_WALLET_ARCHITECTURE.md#phase-07b-medical-records) for the session model, sample-file limits and future authenticated storage requirements.

## Phase 07A — Patient Medical Profile and Smart Wallet Foundation

Smart Wallet has four detail screens for patient information, history, manually recorded vital signs, and cast treatment. The fictional patient can edit personal and emergency contact details, update patient-reported history and enter measurements. Clinician-recorded data is read-only. Profile data lives in a separate in-memory service and its temporary changes clear on session reset, sign-out or reload. The [Smart Wallet architecture](SMART_WALLET_ARCHITECTURE.md) covers roles, privacy and the backend boundary.

### Verification on 26 December 2026

| Check | Result |
| --- | --- |
| `npm run verify` | Strict TypeScript, zero ESLint warnings, 29/29 unit tests including six Wallet tests, and 22/22 pages generated by the production build |
| `npm run test:smoke` | 23/23 in each build including the four detail routes and custom 404 |
| `npm run test:browser` | 112/112 development layouts and shared navigation, theme and keyboard checks |
| `npm run test:landing` | 10/10 layouts per build and public navigation checks |
| `npm run test:auth` | 100/100 layouts per build and patient, doctor, registration, recovery, pairing and session checks |
| `npm run test:device` | 28/28 layouts and 10 simulated states across Home, Monitoring and Battery per build |
| `npm run test:monitoring` | 14/14 layouts and 16 chart combinations per build, with live simulation and shared readings |
| `npm run test:wallet` | 70/70 layouts per build. Personal editing, validation, cancellation, history CRUD, vital entry, BMI, missing states, retry, sign-out, reset and browser-back checks passed. No console warnings or errors. |

Chrome exercised the five Wallet routes at 360, 390, 430, 768, 1280, 1366 and 1920 pixels in Light and Dark modes. Checks covered overflow, touch target heights, bottom navigation clearance, representative text contrast, keyboard focus, text enlargement to 200%, reduced-motion preference and theme persistence. Privacy checks examined local storage, session storage, cookies, IndexedDB and outgoing requests during the active demonstration and after reset or sign-out. Clinical body temperature remained independent of simulated cast readings.

The production Monitoring regression initially detected an unused Wallet CSS preload. The shared navigation and Home shortcut now fetch the Wallet route on navigation. The final Monitoring run passed without warnings.

Thirteen production screenshots are stored locally in `artifacts/phase-07a/`, excluded from Git. The development preview is [Smart Wallet](http://127.0.0.1:3000/patient/wallet). Verification used desktop Chrome emulation. Physical mobile hardware, other engines, assistive technology and full accessibility conformance remain unverified.

## Phase 06 — Real-time sensor monitoring

The current ESP32-C3 Mini prototype uses **one uncalibrated FSR**. The original handover and earlier milestones describe the former four-channel plan and remain intact. The [telemetry architecture](TELEMETRY_ARCHITECTURE.md) describes the current configuration, simulation, calibration boundaries and future API work.

Home, Monitoring, Battery and the notification preview share a five-second simulation. Monitoring supports temperature, relative humidity, FSR counts, acceleration magnitude and angular speed. The technical disclosure shows both motion vectors, the atmospheric measurement and device details. The history picker spans 1 hour, 6 hours, 24 hours or 7 days. Data gaps, unpaired accounts, paused simulation, missing sensors and retained readings are labelled. Display time follows the browser after hydration. Exact UTC fixtures remain available with `?simulation=fixed`.

### Development issue investigation

The local Next development log recorded two related errors on patient routes. Before hydration, a style marked `data-mobile-first-css-rewritten="1"` appeared in the head ahead of the layout's theme style. React matched rewritten app or font CSS against the expected palette text. Recovery then tried to render the layout's raw bootstrap script on the client, which React flagged as non-executable. Inserting a marked style before hydration in Chrome reproduced both errors. The logs do not identify the specific software that inserted the style.

The palette now loads as a static CSS resource through React preinit, preserving native light-dark() behaviour when overriding the system preference. Next Script handles the bootstrap with beforeInteractive. The development indicator is enabled at the top left. The skip link uses absolute positioning to avoid fixed-element style adjustments observed in a mobile preview. The browser regression injects the extra style again and fails on console warnings, errors or unhandled page errors. No hydration warnings are suppressed.

Separate browser checks found a missing favicon fallback and a production preload of unused landing CSS via the sidebar logo. The fallback resolves to the existing icon. The brand link now loads its destination on navigation without prefetching. Patient navigation remains unchanged.

### Verification on 26 December 2026

**Complete.** No dependencies were added or upgraded. The master handover, public routes and five primary patient destinations were preserved.

| Check | Result |
| --- | --- |
| `npm run type-check` and `npm run lint` | Strict checking passed. ESLint passed with zero warnings |
| `npm test` | 23/23 passed, including fixed timestamps, one FSR, provider validation, shared timer, freeze and resume, cleanup, gaps, ranges and 1,400 updates with bounded storage |
| `npm run build` | Next.js 16.5.3 production build passed, 18/18 static pages generated |
| `npm run test:smoke` | 19/19 in development and 19/19 in production, including the custom 404 |
| `npm run test:browser` | 112/112 development layouts and existing keyboard, theme, navigation, contrast and clearance checks passed |
| `npm run test:landing` | 10/10 layouts in each build and public navigation passed |
| `npm run test:auth` | 100/100 layouts in each build, patient, recovery, doctor, pairing, session and storage checks passed |
| `npm run test:device` | 28/28 layouts in each build and 10 shared states on Home, Monitoring and Battery passed with deterministic data |
| `npm run test:monitoring` | 14/14 layouts and 16 sensor/range combinations in each build. Live timestamp advancement, shared paused data, resume, angular speed selection, details, data table, device states, local time, theme persistence and keyboard access passed. No console errors, warnings or page errors in the final monitoring runs |

Chrome tested 360, 390, 430, 768, 1280, 1366 and 1920 CSS pixels in Light and Dark modes. The browser test verified that 10:03 UTC displays as 15:33 in Asia/Kolkata. The marked head insertion was also replayed on Home and Battery without reproducing the React errors. The original browser modifier was not identified. Physical hardware, physical mobile devices, other browser engines and assistive technologies remain unverified.

Seventeen local production screenshots are in `artifacts/phase-06/`, excluded from Git. They include light and dark screens at 360, 390 and 1366 pixels, two additional tall mobile captures, four history views, motion details and the disconnected, stale, partial and missing-sensors scenarios. The temporary production preview on port 3127 was stopped after testing. Development remains at http://127.0.0.1:3000/patient/monitoring.

## Phase 05 — Patient dashboard and battery monitoring

**Complete.** Home uses the fictional Ari profile, original concept illustration, device status, a four-item sensor summary, quick access and a technical notification. Battery adds a charge meter, optional charging label, last successful update, responsive Recharts trend and data table. Home, Monitoring, Battery and the notification preview use the same deterministic history and scenario selection. Skipped pairing now hides readings until the user explicitly explores a sample. Navigation and dependencies are unchanged.

### Verification on 25 December 2026

| Check | Result |
| --- | --- |
| `npm run type-check` and `npm run lint` | Passed with zero warnings |
| `npm test` | 18/18 passed, including four new device and battery tests |
| `npm run build` | Next.js 16.5.3 production build passed and generated 18/18 static pages |
| `npm run test:smoke` | 19/19 in development and 19/19 in production, including the custom 404 |
| `npm run test:browser` | 112/112 development layouts plus keyboard, navigation, theme and mobile clearance checks passed |
| `npm run test:landing` | 10/10 layouts in each build, including Explore Demo, theme persistence and keyboard dismissal |
| `npm run test:auth` | 100/100 layouts in each build and all patient, recovery, doctor and storage checks passed. Skipped pairing stayed unpaired on return login and after leaving the sample preview |
| `npm run test:device` | Both builds passed 28 layout cases, 10 states on each of three pages, history table, keyboard, mobile clearance, notification, shortcut and retry checks |

Chrome covered 360, 390, 430, 768, 1280, 1366 and 1920 pixels in Light and Dark modes. Sixteen viewport screenshots from the local production preview are stored outside Git in `artifacts/phase-05/` as `{dashboard,battery}-{360,390,768,1366}-{light,dark}.png`. Local production checks used port 3127. The development preview remains at http://127.0.0.1:3000.

The [shared telemetry model](PROJECT_ARCHITECTURE.md) uses fixed UTC samples, with a final charge of 79%. Disconnected and stale views preserve the last sample with a previous-readings notice. Missing charge remains unavailable, distinct from a measured zero. There is no hardware validation, polling, battery health estimate, low-charge threshold or clinical interpretation. Other browser engines, physical devices and assistive technologies remain unverified.

## Phase 04 — Authentication and onboarding

Implemented simulated patient registration, phone and PIN sign-in, OTP recovery, fictional profile entry and optional device pairing. Doctor registration and phone sign-in lead to a pending review demonstration. The public portal chooser and Explore Demo remain available. The shared theme popover closes on selection or Escape. No dependencies or live services were added. The [walkthrough](AUTHENTICATION_FLOW.md) covers fixtures, resets, data lifetimes and integration requirements.

### Verification on 25 December 2026

| Check | Result |
| --- | --- |
| `npm run type-check` and `npm run lint` | Passed with strict optional properties and zero lint warnings |
| `npm test` | 14/14 including validation, role hints, expiry, resend, verification reuse, recovery, sign-out and the existing telemetry tests |
| `npm run build` | Passed with Next.js 16.5.3, 18/18 static pages generated |
| `npm run test:smoke` | 19/19 in both development and production including role variants, incomplete setup and the custom 404 |
| `npm run test:browser` | All 112 development layout cases and navigation, theme and keyboard regressions passed |
| `npm run test:landing` | 10/10 layouts in both builds and public navigation, selection dismissal and keyboard dismissal passed |
| `npm run test:auth` | 100/100 layouts in both builds and patient, doctor, sign-out, reset, error, recovery, retry, skip, refresh, preference and storage checks passed |

The local production preview on port 3127 generated 40 full-page screenshots in `artifacts/phase-04/` at 390 and 1366 pixels in both themes. The additional `otp-filled-360-light.png` detail is from the development preview. Screenshots are excluded from Git. The development preview remains at http://127.0.0.1:3000.

Chrome covered 360, 390, 768, 1366 and 1920 pixels in both themes. A filled OTP originally scrolled its first digit out of view at 360 pixels. The corrected input passed a scroll-position assertion and visual inspection. The language persistence check now waits for the stored selection after hydration. Browser checks found only language and theme in local storage, empty session storage, no IndexedDB databases and no tested form values in accessible cookies. The suite uses fictional values and a simulated clock for expiry. Physical devices, other browser engines and screen readers remain unverified.

## Phase 03 — Public landing page

**Complete.** The public page at `/` replaces the temporary patient preview. It includes the original concept artwork, four features, four steps for planned hardware, portal choices and a research and medical limitations notice. Get Started opens the portal choices. Sign In opens the login preview. The patient and doctor links retain the selected role for display only. Explore Demo opens `/patient/dashboard`. The five patient links and simulated service remain unchanged. No dependencies were added or upgraded.

| Check | Result |
| --- | --- |
| `npm run type-check` and `npm run lint` | Passed without reported errors or warnings |
| `npm test` | 9/9 passed |
| `npm run build` | Passed. The landing page is static. Login renders on request to read the role hint |
| `npm run test:smoke` | 15/15 in development and 15/15 in production, including the custom 404 |
| `npm run test:browser` | All 112 existing Chrome layout cases passed, plus keyboard, theme and navigation checks |
| `npm run test:landing` | All 10 layouts passed in each of development and production, with no reported browser errors |

Chrome checks covered 360, 390, 768, 1366 and 1920px in light and dark modes, theme persistence and system preference, keyboard menu dismissal, anchor navigation, calls to action, both role previews and an unknown role. All three patient shortcuts scrolled clear of the bottom bar at 360 and 390px. The first checks identified header overflow at enlarged text and an undersized Home link. Container queries and a minimum link width fixed both, including a 200% text check at 360px.

Full-page Chrome captures from the local production build are saved outside Git in `artifacts/phase-03/` as `desktop-light.png`, `desktop-dark.png`, `mobile-light.png` and `mobile-dark.png`. Chrome simulations do not establish accessibility conformance across browsers, physical devices or assistive technologies. The demos remain public and use simulated readings. Phase 04 awaits approval.

## Phase 02 — UI/UX design system

**Complete.** The original handover, service contracts and deterministic fixtures are unchanged. The root temporarily shares the patient Home preview. Home → Monitoring → Battery → Smart Wallet → Profile is the complete primary navigation. Profile provides settings links and the header bell opens notifications. Doctor pages have a separate header. See [design system](DESIGN_SYSTEM.md) for tokens and component conventions.

Added locally served Inter 5.3.2 and Lucide React 1.96.0. Playwright Core 1.66.1 is a development dependency for repeatable tests with installed Chrome. npm reported zero known vulnerabilities. Next.js generates different type imports for development and production, so `next-env.d.ts` is now ignored and remains on disk.

| Verification on Windows | Result |
| --- | --- |
| `npm run type-check`, `npm run lint` | Passed with zero reported errors or warnings |
| `npm test` | 9 passed, including original service tests, route order and invalid theme storage |
| `npm run build` | Passed, 18 static entries generated |
| `npm run test:smoke` | 15/15 in development and 15/15 in production, including the custom 404 |
| Development component gallery | Available locally in development. Separate production request returned 404 without example controls |
| `npm run test:browser` | 112 Chrome cases passed across 8 pages × 7 widths × 2 themes. No console or page errors recorded |

Widths were 360, 390, 430, 768, 1280, 1366 and 1920 CSS pixels. The matrix covered all five patient destinations, settings, notifications and the gallery. Tests checked primary order, current page, rail position, bottom clearance, chart width, page overflow, selected control sizes and ten contrast pairs per theme. Additional checks covered system changes, persisted overrides, sidebar collapse, skip navigation, tabs, switch, dialog focus return, dropdown dismissal, clinician separation and secondary links.

Initial Chrome checks exposed a CSS transformation that left an explicit dark preference light. Explicit token palettes fixed this. At 360px with text enlarged to 200%, navigation now reflows into two rows. The Home regression check passed. Six screenshots are generated locally in `artifacts/phase-02/`.

Chrome viewport simulations do not establish WCAG conformance. Physical phones, other engines, screen readers and real patient usability remain unverified. Account and language sections are previews. Theme selection works locally. The artwork is provisional. Phase 03 has not started.

## Phase 01 — Project foundation

Completed in local commit `6e4e6bf`.

Implemented directly in the official workspace, preserving the master handover. Created the App Router/strict TypeScript/Tailwind/Recharts foundation, twelve routes, custom 404, typed simulated sensor service, environment template, basic headers, project conventions and automated tests. No final UI, live authentication, database, hardware or deployment is included.

## Verification evidence

Environment: Node v24.14.0, npm 11.9.0 and Git 2.53.0.windows.1. Package versions were queried from npm before installation. Restricted registry access and a failing sandbox process helper required approved execution outside the sandbox.

| Command | Actual result |
| --- | --- |
| `npm install` | Passed; zero known vulnerabilities |
| `npm run type-check` | Passed |
| `npm run lint` | Passed with zero warnings after fixing the PostCSS default export |
| `npm test` | 7 passed, 0 failed |
| `npm run build` | Passed; all 12 requested routes statically prerendered, plus custom not-found handling |
| `npm ci` | Passed; clean lockfile installation, zero known vulnerabilities |
| `npm run verify` | Passed after clean installation: type-check, lint, 7 unit tests and production build |
| `npm run test:smoke` against development | 13 passed, 0 failed: all 12 requested routes return 200, unknown route returns custom 404 |
| `npm run test:smoke` against production | 13 passed, 0 failed on port 3001; temporary production server stopped afterward |
| `npm ls --depth=0` | Exited 0; all direct versions resolved with no invalid peer dependencies. npm lists three optional native/WASM installation artifacts as extraneous even after `npm ci` |

Development preview: `http://127.0.0.1:3000` (hidden loopback process, PID 22584 at verification). Use `npm run dev` to restart if the process has stopped. Server output is in ignored `.dev-server.log` and `.dev-server-error.log` files. HTTP checks verify status codes, main content, simulation wording, English document language and basic security headers; they do not replace browser interaction or accessibility audits.

Dependencies: Next.js / eslint-config-next 16.5.3; React / React DOM 19.3.1; Recharts 3.11.3; Tailwind CSS / @tailwindcss/postcss 4.3.5; TypeScript 5.9.3; ESLint 9.39.5; PostCSS 8.5.35; @types/node 24.19.5; @types/react 19.3.4; @types/react-dom 19.3.0. Complete transitive resolution is in `package-lock.json`.

ESLint compatibility limitation: npm marks ESLint 9.39.5 as unsupported. ESLint 10.17.0 was evaluated, but the React, import and accessibility plugins bundled by Next.js reject its peer version. ESLint 9.39.5 is pinned to preserve a compatible dependency tree and all lint rules. Upgrade when those plugins support ESLint 10; no peer checks were bypassed for the final installation.

## Frontend roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| 01 | Project foundation | Complete |
| 02 | UI/UX design system | Complete |
| 03 | Landing page | Complete |
| 04 | Authentication and onboarding | Complete, simulated only |
| 05 | Patient dashboard and battery monitoring | Complete, simulated only |
| 06 | Real-time sensor monitoring | Complete, simulated only |
| 07A | Patient medical profile and Smart Wallet foundation | Complete, simulated only |
| 07B | Medical records and document management | Complete, simulated only |
| 07C | Symptom diary and Wallet integration | Complete, simulated only |
| 07D | Security architecture and portal separation | Simulated foundation |
| 08 | Doctor portal | Dashboard, directory, profiles, sensor analytics, record and symptom review, clinical notes, treatment management, timeline, read-only Patient View and clinical alerts complete in simulation |
| 08H | Appointments & Follow-ups | Complete, simulated only |
| 08I | Reports & Doctor Portal Integration | Complete, simulated only |
| 09 | Multilingual Support | Planned |

## Limitations and outstanding work

- The public patient preview uses fictional data. Clinical pages use simulated browser authorization. Production protection requires server enforcement.
- No real records, live device data, production authentication, medical algorithm or validated clinical thresholds.
- English interface only. Malayalam, Tamil, Hindi and Telugu are selectable preferences awaiting translation.
- No Supabase, FastAPI, MQTT, physical hardware or cloud connection.
- FSR calibration and hardware acquisition configuration remain experimental work.
- The active roadmap covers Patient Portal and Doctor Portal. Backend governance remains a separate permission boundary.
- Phase 09 multilingual support is the remaining planned frontend phase.
