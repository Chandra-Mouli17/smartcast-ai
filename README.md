# SmartCast AI

SmartCast AI is an orthopaedic cast monitoring and early-warning research prototype. The public landing page explains the proposed device and links to the patient and doctor previews. All telemetry is **simulated demonstration data** and cannot guide diagnosis or treatment.

## Requirements and installation

Use Node.js 24.14+ within the Node 24 major and npm 11. Git is required for version control. The public demo runs without a Supabase account, Python runtime or hardware.

Run in PowerShell:

```powershell
Set-Location -LiteralPath 'C:\BIRAC E-YUVA\SmartCast - AI'
npm ci
npm run dev
```

Visit http://127.0.0.1:3000. The dev server binds to loopback. No `.env` is required for the simulation. Never put secrets in `NEXT_PUBLIC_*` variables.

## Connected fictional demo

Phase 10 adds a separate connected sign-in on both portal sign-in screens. Use [the backend runbook](docs/CONNECTED_DEMO.md) to apply the migrations, provision the fictional accounts and enable the connected pages locally. The public preview and simulated sign-in remain available.

## Verification

```powershell
npm run type-check
npm run lint
npm test
npm run build
```

`npm run verify` runs those four checks in order. `npm test` uses Node's built-in test runner and native TypeScript support, with no extra test framework. Against a running development or production server, in a second terminal:

```powershell
npm run test:smoke
```

For another local port, set `$env:SMOKE_BASE_URL='http://127.0.0.1:3001'`. Smoke tests only allow loopback targets. To preview a production build, stop the dev server and run `npm start` after `npm run build`.

For the Chrome suites, set `NEXT_PUBLIC_SMARTCAST_DIAGNOSTICS=true` before starting the development server. This enables scenario selectors and the diagnostic footer. The normal development server and production builds hide these controls. Set `SMOKE_BASE_URL` when using a port other than 3000.

With Chrome installed, run `npm run test:browser` against the development server for the design system. Run `npm run test:landing` for the public page, `npm run test:auth` for onboarding, `npm run test:device` for the dashboard and `npm run test:monitoring` for live simulation and charts. All use Playwright Core. Run `npm run test:wallet` against the development server for medical profile interactions and privacy. Set `WALLET_SCREENSHOTS=1` on the development server to capture the Wallet screens. Run `npm run test:medical-records` against the development server for document workflows, file downloads and privacy. Set `WALLET_SCREENSHOTS=1` on the development server to capture Phase 07B evidence. Run `npm run test:symptom-diary` against the development server for diary workflows and privacy. The same `WALLET_SCREENSHOTS=1` setting captures Phase 07C evidence. Run `npm run test:security` against the development server to check the simulated portal and relationship boundaries. Set `SECURITY_SCREENSHOTS=1` against production to capture Phase 07D. Run `npm run test:doctor-dashboard` on the development server for clinical dashboard and notification previews. Set `DOCTOR_SCREENSHOTS=1` on the development server to capture Phase 08A. Screenshot directories under `artifacts/` stay outside Git.

## Routes

| Area | Paths |
| --- | --- |
| Public | `/`, `/login`, `/register`, `/verify-otp`, `/setup-pin`, `/onboarding` |
| Patient demonstrations | `/patient/dashboard`, `/patient/monitoring`, `/patient/battery`, `/patient/wallet`, `/patient/profile` |
| Smart Wallet details | `/patient/wallet/patient-details`, `/patient/wallet/medical-history`, `/patient/wallet/vital-signs`, `/patient/wallet/treatment`, `/patient/wallet/medical-records`, `/patient/wallet/symptom-diary` |
| Portal sign-in | `/patient/sign-in`, `/doctor/sign-in` |
| Doctor demonstration | `/doctor/dashboard`, `/doctor/patient-view` |
| Shared | `/notifications`, `/settings` |
| Development only | `/design-system` |

At `/`, Get Started jumps to the portal choices. Sign In opens `/login`. Choosing a portal opens its dedicated sign-in page. The original role-query links remain available. Explore Demo opens the simulated patient dashboard directly.

Patient navigation follows Home → Monitoring → Battery → Smart Wallet → Profile. Open the header bell for notifications or Profile for account, language and appearance. Light, Dark and System preferences persist locally. See the [design system](docs/DESIGN_SYSTEM.md) for tokens, breakpoints, components and accessibility guidance.

The patient preview is public. Doctor pages use fictional accounts and simulated access controls. These checks do not establish production security. Unknown paths return a custom HTTP 404 page.

## Explore simulated telemetry

Open [Home](http://127.0.0.1:3000/patient/dashboard) to see the sample device, latest update and sensor summary. [Battery](http://127.0.0.1:3000/patient/battery) shows charge history and [Monitoring](http://127.0.0.1:3000/patient/monitoring) shows sample sensor readings. Each chart has a keyboard-accessible **View data table** disclosure.

In diagnostic mode, open **Demo pages** in the patient footer and change **Simulated device state**. The choice follows client navigation. Refreshing restores the public paired demo. Try **Disconnected**, **Stale telemetry** and **Missing charge** to see how previous and unavailable values are labelled. An account that skipped pairing can explore a sample device without changing its pairing status.

The live demonstration updates every five seconds while a device view is open. Choose a sensor card and one of the four time ranges. Monitoring shows the single uncalibrated FSR, MPU6050 acceleration and angular velocity, and BME280 environmental temperature and humidity. Expand **Technical sensor details** for environmental air pressure and precise timestamps. Orientation estimates and movement and pressure classifications await the hardware and algorithm team's validated algorithms. The single-FSR ESP32-C3 Mini setup is the current assumption pending final hardware confirmation.

**Report symptoms** opens the existing Symptom Diary. Reports stay in the demo session. Monitoring shows connectivity and packet freshness separately. The four fixed samples are now dated 26 December 2026, 06:12–06:15 UTC, to align with the clinical demo. [Fixed Monitoring](http://127.0.0.1:3000/patient/monitoring?simulation=fixed), [Telemetry architecture](docs/TELEMETRY_ARCHITECTURE.md)

## Explore Smart Wallet

[Open Smart Wallet](http://127.0.0.1:3000/patient/wallet) to view the fictional patient details, medical history, vital signs and cast treatment. Open **Wallet demo options** for missing information or a simulated failure and retry. Patient-entered data stays in memory until the demo resets, the account changes or signs out, or the page reloads. The vital signs use their own manual-entry service.

[Open Medical records](http://127.0.0.1:3000/patient/wallet/medical-records) to search, filter and preview fictional documents. **Add Document** accepts only the bundled PDF, JPG and PNG samples. The records view includes demo options for an empty list, a simulated service failure and a one-time upload failure. Clinician-issued examples are read-only. Downloading a sample explicitly saves a fictional file to your device.

[Open Symptom diary](http://127.0.0.1:3000/patient/wallet/symptom-diary) to try a fictional observation. Record pain, symptoms or a brief note, then review or update the entry. Use **History period** to choose 7 days, 30 days or all entries. **View data table** lists the observations in the pain history. **Diary demo options** demonstrates an empty diary and a recoverable error. A clinician does not monitor the diary.

See [Smart Wallet architecture](docs/SMART_WALLET_ARCHITECTURE.md) for the date, source, document, diary and permission models.

## Try the sign-in demo

Use fictional data only. Select **Fill example** on the sign-in screen or use the numbers below with India (+91).

| Portal | Returning demo number | Sign-in | Registration or request number |
| --- | --- | --- | --- |
| Patient | `0000000001` | Default PIN `2468` | `0000000003` |
| Doctor, verified demo | `0000000002` | On-screen code `123456` | `0000000004` for a pending request |
| Doctor, pending or suspended demo | `0000000005` or `0000000006` | On-screen code `123456` | — |

Start patient registration at `/register` and use the built-in sample profile and device code `SC-DEMO-01`. Pairing can be skipped. **Request doctor access** opens a pending fictional review at `/register?role=doctor`. The pre-seeded verified doctor can open the simulated dashboard and assigned patients in read-only Patient View.

Sign out from Profile or the doctor dashboard to try returning in the same tab. Reload or choose **Reset demo** to restore the fictional accounts. The app saves only appearance and language preferences. Select a language from the header, registration or Settings. See the [authentication walkthrough](docs/AUTHENTICATION_FLOW.md) for recovery, error cases and backend requirements.

## Explore the clinical dashboard

Sign in with the verified fictional doctor fixture. The clinical dashboard shows assigned patients, device status, priority alerts, follow-ups and activity. Recent patient names open clinical profiles. The bell opens notification previews. Marking a preview read affects only the unread count for the current session. [Doctor Portal](http://127.0.0.1:3000/doctor/sign-in), [Clinical dashboard](http://127.0.0.1:3000/doctor/dashboard)

Search the patient directory by name or reference, and expand **Filters and sorting** for device, alert, cast-record and sort controls. Patient overviews show demographics, fracture and cast information, device status and freshness, unresolved alerts and follow-ups. **View complete patient information** opens the separately authorized, read-only Patient View with medical history, vital signs, emergency contact and treatment details. **More clinical tools** opens read-only medical records or symptom review for the selected patient. [Patient directory](http://127.0.0.1:3000/doctor/patients)

Run `npm run test:patient-directory` and `npm run test:monitoring` with Chrome against the development server. Set `PORTAL_REFINEMENT_SCREENSHOTS=1` to capture Phase 08B.1 evidence in the ignored `artifacts/phase-08b1/` directory. Patient routes use internal fictional identifiers. Real records require server authorization, relationship checks and database RLS.

## Architecture and boundaries

Doctor Monitoring provides authorized historical charts, quality checks, per-axis statistics, raw-data paging and a local simulated CSV download. Run `npm run test:doctor-analytics` against a local server. Set `DOCTOR_ANALYTICS_SCREENSHOTS=1` for ignored evidence under `artifacts/phase-08c/`. [Advanced sensor analytics](http://127.0.0.1:3000/doctor/monitoring)

Run `npm run test:clinical-review` with Chrome for the medical records and symptom review workflows. Set `CLINICAL_REVIEW_SCREENSHOTS=1` for evidence under `artifacts/phase-08d/`. Clinicians review the shared baseline fixtures. Patient-session edits remain local to the patient's session.

**More clinical tools** also opens Clinical Notes and Treatment Management for the authorized fictional patient. Run `npm run test:clinical-treatment` with Chrome. Set `CLINICAL_TREATMENT_SCREENSHOTS=1` to capture evidence under `artifacts/phase-08e/`. Drafts, confirmed treatment revisions, cast events and the simulated action history end with the clinician session.

**Clinical timeline** in the same menu groups authorized baseline and session events by date. **View complete patient information** opens the read-only patient-facing Home, Monitoring, Battery, Smart Wallet and Profile under the clinician's active account. Run `npm run test:clinical-timeline` against a local build with Chrome. Set `CLINICAL_TIMELINE_SCREENSHOTS=1` to capture evidence under `artifacts/phase-08f/`.

**Alerts** opens the simulated Alert Center. Select a patient from the filters or open **Patient alert history** from a clinical profile. Use the bell to read notifications and open details. Acknowledgment, review, simulated escalation and resolution are separate actions. Patient notifications use the fictional patient-facing baseline. Run `npm run test:clinical-alerts` against a local build with Chrome. Set `CLINICAL_ALERT_SCREENSHOTS=1` for captures under `artifacts/phase-08g/`.

**Appointments** opens the doctor calendar and list at `/doctor/appointments`. Open a booking at `/doctor/appointments/[appointmentId]` or select a patient from the profile. **Smart Wallet → Appointments & follow-ups** opens `/patient/wallet/appointments`. Sign in as the demo patient to submit requests. Separate sessions start from the same fictional baseline. Run `npm run test:appointments` with Chrome and set `APPOINTMENT_SCREENSHOTS=1` to capture `artifacts/phase-08h/`.

**Reports** opens `/doctor/reports` for verified demo clinicians. Choose an assigned patient, inclusive UTC dates and sections for a recovery, sensor, symptom, treatment, alert or appointment report. Generate a preview, then download a local PDF or a CSV of eligible rows. Session history clears on exit, account change, expiry, reset or reload. Smart Wallet retains seven modules. Medical Records includes an explicitly issued fictional lab report for its owner.

Run `npm run test:clinical-reports` with Chrome. Set `REPORT_SCREENSHOTS=1` to save screenshots and sample exports under `artifacts/phase-08i/`. The two user-facing portals are Patient and Doctor.

See [security architecture](docs/SECURITY_ARCHITECTURE.md), [Doctor Portal contract](docs/DOCTOR_PORTAL_ARCHITECTURE.md), [project architecture](docs/PROJECT_ARCHITECTURE.md), [development progress and roadmap](docs/DEVELOPMENT_PROGRESS.md), and [agent conventions](AGENTS.md). The original `Mimir_SmartCast_Master_Handover.md` remains the authoritative product reference.

Next.js, React, Tailwind CSS and Recharts versions are pinned; the lockfile records the complete dependency resolution. Tailwind's Next.js integration follows the [official PostCSS setup](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

## Languages and report exports

The interface uses English, Malayalam (മലയാളം), Tamil (தமிழ்), Hindi (हिन्दी) and Telugu (తెలుగు), in that order. English is the default. Select a language in either portal. The app saves only its code in `smartcast.language`. Unsupported values fall back to English. A storage restriction allows a temporary choice in the current document.

The root next-intl provider reads the five local JSON catalogs in `messages/`. Switching language updates the document language and presentation within the existing session. The bundled Noto Sans fonts cover the four Indic scripts. Local dates follow the selected locale. Report periods, sensor timestamps in exports and the CSV schema use UTC.

PDF headings, labels and system statuses follow the selected language. PDFMake uses embedded text for ordinary English reports. For Indic text the browser shapes the lines with the bundled fonts and embeds images of those lines. This preserves character positioning but limits text selection, search and screen-reader access. CSV headers, measurements, source documents, identifiers and authored clinical content retain their original form.

Run `npm test` for catalog parity, placeholders, native scripts and authorization. Run `npm run test:multilingual` with Chrome against the local server. Set `MULTILINGUAL_SCREENSHOTS=1` to save fictional screenshots and PDFs under `artifacts/phase-09/`. The translations require qualified language and clinical review before real use.

The connected demo supports in-app notices and database-backed records. All telemetry remains simulated. The app includes no clinical algorithms, hardware integration or external notification delivery.
