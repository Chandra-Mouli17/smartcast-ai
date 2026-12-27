# SmartCast AI project conventions

- Scope: complete only the currently authorised phase. The master handover is authoritative; preserve it.
- Stack: Next.js App Router, strict TypeScript, Tailwind CSS, Recharts, ESLint, npm and Git. Use `src/` and the `@/` alias. Do not add dependencies without a concrete need.
- Keep route modules thin. Put feature presentation in `src/features/`, reusable UI in `src/components/`, domain contracts in `src/types/`, and data access in `src/services/`. Keep deterministic fixtures in `src/data/mock/`.
- Default to Server Components. Use client boundaries only for interactive code such as Recharts. Avoid empty scaffolding, speculative abstractions and duplicated state.
- Native Node tests import `.ts` modules by relative path. Use type-only imports and erasable TypeScript syntax. Node 24.14+ is the tested runtime.
- Do not claim diagnosis, medical accuracy or clinical safety. Label all simulated values. FSR counts require per-sensor calibration; they are not intracompartmental pressure. BME280 measures atmosphere, temperature and humidity. Do not invent clinical thresholds or risk percentages.
- Preserve the public patient preview and the simulated Doctor Portal boundary. Use adapter-resolved identities and explicit permissions for demo checks. Keep Patient View read-only with the clinician identity, and run `npm run test:security` for portal or authorization changes. Production requires server authorization, relationship checks and database RLS.
- Never commit secrets, real patient information or `.env` files. Only `.env.example` is tracked. `NEXT_PUBLIC_*` values are public. Keep Phase 04 simulated with no SMS, live Supabase, hardware or deployment.
- Keep fictional accounts, phone numbers, PINs, OTPs and onboarding state in memory. Only appearance and language preferences may persist. Role hints and pending doctor reviews convey no privileges. Preserve public Explore Demo access.
- Follow docs/DESIGN_SYSTEM.md. Reuse typed components and the theme palette. Preserve semantic headings, labels, focus, reduced motion, skip links, 44px targets where practical and chart tables. Check both themes on phone, tablet and desktop.
- Keep patient navigation in order (Home, Monitoring, Battery, Smart Wallet, Profile). Keep notifications in the header, settings under Profile and clinician workflows separate.
- For UI work, run npm run test:browser against the development server with Chrome installed. Keep /design-system development-only.
- Run `npm run test:landing` and `npm run test:auth` for portal, shared navigation or onboarding changes. Use only fictional fixtures from `src/data/mock/accounts.ts`.
- For device views, reuse the shared telemetry provider and run `npm run test:device` and `npm run test:monitoring`. Keep unpaired accounts separate from the public paired preview. Mark retained readings as previous and preserve missing values. Phase 06 uses an ESP32-C3 Mini configuration with one uncalibrated FSR. Preserve the original handover and its historical proposal.
- Apply existing portal authorization before projecting dashboard rows or calculating totals. Keep notification read markers in memory and separate from clinical alert state. Run `npm run test:doctor-dashboard` for dashboard changes.
- Keep Smart Wallet edits in the current demo session in memory. Run `npm run test:wallet` for Wallet changes. Vital signs come from the independent manual-entry service and clinician-recorded material is read-only in patient views.
- Keep medical document metadata and simulated transfers in memory. Accept only bundled fictional samples, keep binary assets byte-for-byte, and run `npm run test:medical-records` for document changes.
- Keep symptom diary data in the session service. Preserve missing scores and symptoms, separate observations from telemetry, and run `npm run test:symptom-diary` for diary changes.
- Keep clinical reviews read-only and patient-scoped. Recheck records permission and ownership for preview and download, and require diary and telemetry access for comparison. Run `npm run test:clinical-review` for these workflows.
- Keep clinician notes, treatment revisions, cast events and audit history session-scoped. Recheck permissions and authorship at each action. Preserve finalized notes and previous treatment versions, and run `npm run test:clinical-treatment`.
- Build the timeline from authorized clinical sources. Preserve date precision, omit drafts and operational audit events, and use the separate Patient View read policy for patient-facing baseline projections. Run `npm run test:clinical-timeline`.
- Keep alert receipt, notification reads, acknowledgment, review, escalation and resolution independent. Recheck recipient and relationship authorization for every action. Run `npm run test:clinical-alerts` for alert and notification changes.
- Keep appointment requests and confirmed slots distinct. Recheck ownership, availability and revision before saving. Run `npm run test:appointments` for scheduling and follow-ups. The two portals share no mutable clinical state.
- Keep report snapshots in the clinician session. Recheck patient, section and export permissions on each access and again before downloading. Exclude drafts and keep issued patient records separate. Run `npm run test:clinical-reports` for reports. The active roadmap has two portals and Phase 09 multilingual support.
- Keep the five message catalogs in English, Malayalam, Tamil, Hindi, Telugu order. Use the root language provider for interface labels, preserve original clinical content and store only the language code. Run `npm run test:multilingual` for UI, locale and report changes. Check native-script rendering and inspect PDF exports in each language. Medical translations require qualified review.
- Keep UTC timestamps internally and format local time after hydration. Use the fixed simulation for exact fixture assertions. Do not create page-specific generators or connect to a backend or hardware in this phase.
- Run `npm run type-check`, `npm run lint`, `npm test`, and `npm run build` after meaningful changes. Run `npm run test:smoke` against the local server for all routes and custom 404. Add meaningful tests for service/domain behavior; never weaken checks to make them pass.
- Record actual verification results and limitations in `docs/DEVELOPMENT_PROGRESS.md`. Review staged changes and secret exclusions before committing. Never invent Git identity or push without authorisation.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
