# Phase 10A–10E connected demo

Use fictional information only. Telemetry still uses the existing simulation. The connected pages operate on the Supabase project configured for the local server. The public preview, sample PINs and mock OTPs operate independently.

## Start locally

1. Install the locked packages with `npm ci`. Use Node 24.14+ and npm 11.
2. Set `SMARTCAST_CONNECTED=true` in the ignored `.env.local` alongside `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Use the publishable key. The application requires no service-role key. The feature defaults to disabled.
3. For the existing Mumbai SmartCast-AI project, the migrations are already applied. For a new project, verify the project name, region and reference before using `npx --yes supabase@3.8.0 link --project-ref <verified-ref>`. Run `node --test tests/backend.test.ts` and inspect `npx --yes supabase@3.8.0 db push --remote --dry-run --skip-vault`. Apply only the reviewed migrations with `npx --yes supabase@3.8.0 db push --remote --skip-vault`.
4. The project operator runs `npx --yes supabase@3.8.0 login` and then `node --env-file=.env.local scripts/provision-demo.mjs` in a private interactive terminal. This is a one-time setup for the SmartCast-AI project in Mumbai. The script verifies the project and key, creates confirmed fictional Auth users, prompts for separate passwords and enrolls a doctor authenticator. Enter the setup key into a trusted authenticator and provide the current code locally. Keep credentials and codes private. The operator's CLI session grants the fictional role and relationship. The script preserves existing suspensions and revocations.
5. Run `npm run dev`. Select **Connected sign-in** from the patient or doctor sign-in screen. For simultaneous use, open separate Chrome profiles. Both portals share one session cookie per browser profile. The local paths are `/patient/records` and `/doctor/records`.

## Interview walkthrough

- Sign in as `ari.sample@smartcast.example` with the patient password. Enter fictional details, history, a vital sign and a diary observation. The pain score and symptoms are optional. Add a bundled sample document and request a future appointment.
- Sign in as `mira.sample@smartcast.example` with the doctor password and a current authenticator code. Select Ari Sample, review the entries, download the sample, accept the request, save a cast treatment plan and finalize a clinical note. Save a separate draft to show that reports omit drafts.
- Record a fictional alert. Refresh the patient portal and mark its notification as read. Confirm that the clinician can still acknowledge, review, escalate and resolve the alert. The patient sees treatment and appointment updates after refresh.
- Open Reports, generate the authorized summary and download the PDF. Change language using the header. Sign out in both profiles. The public Explore Demo flow remains available without credentials.

## Access and persistence

The app uses same-origin JSON POST requests to `/api/records`. The access token stays in a Strict, HttpOnly cookie with a maximum 30-minute browser lifetime. HTTPS uses a Secure host-only cookie. The server checks the Auth user and database identity on each operation. Supabase RLS checks the live session, account status, verified doctor factor and assurance, assignment and resource permission. A role hint or public Auth signup cannot grant access. Session removal, suspension or assignment revocation ends the corresponding access. Log out before changing roles.

The five migrations create operator-managed accounts and assignments, append-only records, appointment and alert cases, recipient notices and a private storage bucket. Patient details and treatment retain revisions. Notes and drafts are doctor-only. Appointment requests do not reserve a slot. Confirmation checks the current revision and prevents duplicate booked start times for the doctor or patient. Alerts are clinician-entered fixtures. Reading a notification does not change the alert. No background delivery runs.

The document handler uses a bundled sample allowlist. It checks ownership, object path and exact bytes before returning a private download. Metadata is written first. A failed upload can leave metadata without a file. The server rejects missing or altered files. Storage policies scope the object path and MIME limits. The application accepts only bundled samples.

The connected report uses one RLS-filtered snapshot of the available sections. It excludes drafts, documents and simulated sensor rows. Preview and PDF export require separate checks. A second export check rejects a changed snapshot. Clinical text stays in the original language. Medical translations require qualified review.

## Limits

The connected workspace covers a focused subset of the simulation. It supports one symptom per diary entry, single-start appointments and comprehensive PDF summaries. The simulation retains its richer forms, charts, timeline, Patient View, report filters and CSV export. No automatic clinical decisions, real patient data, hardware or external delivery are supported. This is a research demonstration.

Run `npm run verify`, `npm run test:smoke` and the Chrome suites listed in the README. PostgreSQL tests use PGlite with fixtures for the Supabase Auth and Storage interfaces. They require no cloud credentials. Hosted tests require separate fictional accounts. Do not run destructive test cleanup against interview accounts.
