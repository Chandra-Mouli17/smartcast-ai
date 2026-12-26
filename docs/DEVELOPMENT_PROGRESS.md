# Development progress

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
| 07 | Smart Wallet | Placeholder only |
| 08 | Doctor portal | Placeholder only |
| 09 | Notifications, settings and languages | Theme and language preferences only, translations pending |
| 10 | Frontend integration | Not started |
| 11 | Testing and optimisation | Regression checks through Phase 06 |
| 12 | Frontend finalisation | Not started |

## Limitations and outstanding work

- Demonstration routes are publicly accessible; no role-based protection is claimed.
- No real records, live device data, production authentication, medical algorithm or validated clinical thresholds.
- English interface only. Malayalam, Tamil, Hindi and Telugu are selectable preferences awaiting translation.
- No Supabase, FastAPI, MQTT, physical hardware or cloud connection.
- FSR calibration and hardware acquisition configuration remain experimental work.
- No remote push or deployment. Git commands use the exact workspace `safe.directory` setting per invocation because of differing repository ownership. Global trust settings are unchanged.
- Await approval before starting Phase 07.
