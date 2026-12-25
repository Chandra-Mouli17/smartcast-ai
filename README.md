# SmartCast AI

SmartCast AI is an orthopaedic cast monitoring and early-warning research prototype. The public landing page explains the proposed device and links to the patient and doctor previews. All telemetry is **simulated demonstration data** and cannot guide diagnosis or treatment.

## Requirements and installation

Use Node.js 24.14+ within the Node 24 major and npm 11. Git is required for version control. No Supabase account, Python runtime or hardware is needed for this frontend phase.

Run in PowerShell:

```powershell
Set-Location -LiteralPath 'C:\BIRAC E-YUVA\SmartCast - AI'
npm ci
npm run dev
```

Visit http://127.0.0.1:3000. The dev server binds to loopback. No `.env` is required. Optionally copy `.env.example` to `.env.local`; the only supported data source is `simulated`. Never put secrets in `NEXT_PUBLIC_*` variables. Unsupported data-source settings fail explicitly.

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

With Chrome installed, run `npm run test:browser` against the development server for the design system and `npm run test:landing` for the public page. The latter also works against a local production build. Both use Playwright Core. Screenshots under `artifacts/phase-02/` and `artifacts/phase-03/` stay outside Git.

## Routes

| Area | Paths |
| --- | --- |
| Public | `/`, `/login`, `/register`, `/verify-otp`, `/setup-pin`, `/onboarding` |
| Patient demonstrations | `/patient/dashboard`, `/patient/monitoring`, `/patient/battery`, `/patient/wallet`, `/patient/profile` |
| Doctor demonstration | `/doctor/dashboard` |
| Shared | `/notifications`, `/settings` |
| Development only | `/design-system` |

At `/`, Get Started jumps to the portal choices. Sign In opens `/login`. Choosing a role displays the corresponding public preview at `/login?role=patient` or `/login?role=doctor`. Explore Demo opens the simulated patient dashboard directly.

Patient navigation follows Home → Monitoring → Battery → Smart Wallet → Profile. Open the header bell for notifications or Profile for account, language and appearance. Light, Dark and System preferences persist locally. See the [design system](docs/DESIGN_SYSTEM.md) for tokens, breakpoints, components and accessibility guidance.

All portal routes are public demonstrations. No sign-in, OTP, PIN storage, account creation, role checks or patient records exist. The monitoring page renders fixed synthetic sensor samples and a Recharts temperature chart with a table alternative. Unknown paths return a custom HTTP 404 page.

## Architecture and boundaries

See [project architecture](docs/PROJECT_ARCHITECTURE.md), [development progress and roadmap](docs/DEVELOPMENT_PROGRESS.md), and [agent conventions](AGENTS.md). The original `Mimir_SmartCast_Master_Handover.md` remains the authoritative product reference.

Next.js, React, Tailwind CSS and Recharts versions are pinned; the lockfile records the complete dependency resolution. Tailwind's Next.js integration follows the [official PostCSS setup](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

No production database, medical algorithms, live telemetry, notification delivery, translation engine or deployment is included.
