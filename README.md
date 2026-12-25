# SmartCast AI

Phase 01 frontend foundation for a cast-monitoring and early-warning prototype. All telemetry is **simulated demonstration data**. This is not a diagnostic or treatment device.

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

## Routes

| Area | Paths |
| --- | --- |
| Public | `/`, `/login`, `/register`, `/verify-otp`, `/setup-pin`, `/onboarding` |
| Patient demonstrations | `/patient/dashboard`, `/patient/monitoring`, `/patient/wallet` |
| Doctor demonstration | `/doctor/dashboard` |
| Shared | `/notifications`, `/settings` |

All routes are publicly accessible placeholders. No sign-in, OTP, PIN storage, account creation, role checks or patient records exist. The monitoring page renders fixed synthetic sensor samples and a basic Recharts temperature chart with a table alternative. Unknown paths return a custom HTTP 404 page.

## Architecture and boundaries

See [project architecture](docs/PROJECT_ARCHITECTURE.md), [development progress and roadmap](docs/DEVELOPMENT_PROGRESS.md), and [agent conventions](AGENTS.md). The original `Mimir_SmartCast_Master_Handover.md` remains the authoritative product reference.

Next.js, React, Tailwind CSS and Recharts versions are pinned; the lockfile records the complete dependency resolution. Tailwind's Next.js integration follows the [official PostCSS setup](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

No production database, medical algorithms, live telemetry, notifications, translation engine or deployment is included. Final UI design starts only with approval for Phase 02.
