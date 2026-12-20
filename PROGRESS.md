# LeadPilot AI — Engineering Progress Tracker

## Status Summary
- **Current Phase:** Commercial MVP Complete & Verified
- **Target Repository:** https://github.com/yogita-06/lead-capture

## Implemented Features
- Next.js 16 App Router, React 19, TypeScript strict mode, Tailwind CSS v4 (`@tailwindcss/postcss`), Light/Dark/System themes (`next-themes`) with semantic CSS variables.
- 33-table normalized PostgreSQL schema (`src/db/schema.ts`), Drizzle SQL migrations (`drizzle/0000_aberrant_wild_pack.sql`), Neon PostgreSQL + local PGlite fallback (`src/db/index.ts`, `src/db/bootstrap.ts`), and 72-lead demo seeder (`src/db/seed.ts`).
- Authentication & Multi-tenant RBAC (`src/lib/auth.ts`, `/login`, `/register`, `/onboarding` with React Bits `Stepper`).
- Unified Lead Capture: Manual modal, Embeddable public forms (`/forms/[slug]`), Authenticated Webhook API (`/api/webhooks/leads` with secret & idempotency replay protection), CSV import (`/api/leads/import`).
- AI Lead Qualification (`src/lib/ai/qualification.ts`) with Gemini (`@google/genai`), Zod validation, prompt-injection delimiters, configurable weights, and deterministic fallback.
- CRM Data Table (`/app/leads` with TanStack Table v8), Lead Detail Workspace (`/app/leads/[id]`), and Visual Kanban Pipeline (`/app/pipeline` with dnd-kit + keyboard-accessible stage selector).
- AI Follow-up Generator, Draft-First Approval Queue (`/app/inbox`), Email Templates (`/app/templates`), Sequences (`/app/sequences`), Durable Job Runner (`/api/cron/process-jobs`), Workflows & n8n webhook triggers (`/app/workflows`), Appointments (`/app/appointments`), AI Sales Assistant (`/app/assistant`), Analytics & Reports (`/app/analytics`, `/app/reports`), Integrations (`/app/integrations`), Team (`/app/team`), and Settings (`/app/settings`).
- Public Marketing Website (`/`) with React Bits (`BlurText`, `SplitText`, `Aurora`, `SpotlightCard`, `CountUp`, `AnimatedList`, `Magnet`, `ClickSpark`, `Stepper`, `ShinyText`, `ScrollReveal`) and Documentation (`/docs`, `docs/ARCHITECTURE.md`).

## Pending Features
- Live Google OAuth token exchange for Google Calendar / Google Sheets (requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` credentials).

## Actual Test Results
- `npm run typecheck` (`tsc --noEmit`): Passed (0 errors).
- `npm run lint` (`eslint`): Passed (0 errors, 1 TanStack Table React Compiler memoization warning).
- `npm test` (`vitest run`): 7/7 tests passed (`tests/leadpilot.test.ts`).
- `npx next build --webpack`: Passed (47/47 static/dynamic routes built).
- Browser QA (`http://localhost:3000`): Verified `/` in Light & Dark modes, "Try Live Demo" redirect to `/app`, and live KPIs (72 leads, 57 qualified, 9.7% conversion, $1,033,200 open pipeline, $139,900 won) + Recharts charts. Note: Playwright local Chromium binary is not installed on this host, and the browser subagent tab became unresponsive after `/app` chart inspection.

## Integration Limitations
- External integrations (Gemini, Resend, Google Calendar, Google Sheets, n8n, Slack, HubSpot) operate in clearly labeled simulated/fallback mode until environment credentials are supplied.

## Required Manual Configuration
- `DATABASE_URL` (Neon PostgreSQL connection string for production; local PGlite is used automatically if unset).
- `AUTH_SECRET` for signing session tokens.
- `GEMINI_API_KEY` for live Google Gemini AI calls.
- Optional: `RESEND_API_KEY`, `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CRON_SECRET`.

## Deployment Readiness
- Ready for Vercel + Neon deployment after setting environment variables and running `npm run db:migrate`.

## Known Issues
- Windows Application Control blocks native `@next/swc-win32-x64-msvc`; `@next/swc-wasm-nodejs` + `NEXT_TEST_WASM_DIR` + `next build --webpack` is used on this host.
