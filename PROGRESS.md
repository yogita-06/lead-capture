# LeadPilot AI — Engineering Progress Tracker

## Status Summary
- **Current Branch:** `harden/production-readiness`
- **Target Repository:** https://github.com/yogita-06/lead-capture

## Implemented & Hardened Features
- **Core Platform:** Next.js 16 App Router, React 19, TypeScript strict mode, Tailwind CSS v4 (`@tailwindcss/postcss`), Light/Dark/System themes (`next-themes`), and React Bits UI components.
- **Database & Migrations:** 34-table normalized PostgreSQL schema (`src/db/schema.ts`), Drizzle SQL migrations (`drizzle/0000_*`, `drizzle/0001_*`), Neon PostgreSQL (`@neondatabase/serverless`) with production fail-closed guard (local PGlite allowed only in dev/test or when `ALLOW_LOCAL_PGLITE=true`).
- **Authentication & Multi-Tenant Security:** Bcrypt password hashing, signed HttpOnly JWT sessions (`AUTH_SECRET` enforced >= 32 chars in production), server-side RBAC (`owner`, `admin`, `sales_rep`, `viewer`), cross-tenant ownership checks (`assertUserInOrganization`), controlled registration (`ALLOW_PUBLIC_REGISTRATION` / `REGISTRATION_INVITE_CODE`), and PostgreSQL/Upstash-backed rate limiting (`rate_limit_buckets`).
- **Demo Isolation & Safety:** Per-visitor isolated demo organizations (`demo-<id>`), reset restricted to caller's own active demo session, paid Gemini API calls disabled in demo mode by default, external email/webhook/calendar operations safely simulated.
- **Lead Capture, AI & Automation:** Embeddable forms (`/forms/[slug]` with `consentGiven` defaulting to `false`), per-organization authenticated webhook ingestion (`/api/webhooks/leads` with `x-webhook-secret` & `x-idempotency-key`), CSV import honoring `skipDuplicates`, atomic email delivery claims with Resend `Idempotency-Key`, multi-step sequence scheduler with `lead_replied` stop condition and abandoned-job recovery, appointment creation & rescheduling conflict checks, and `/api/health`.

## Pending / Incomplete Integrations
- **Google Calendar & Google Sheets OAuth:** Integration cards and configuration storage are implemented, but full OAuth2 token exchange and live Google API sync are not yet implemented (`status: not_configured`).
- **HubSpot CRM & Slack:** Optional webhook/adapter targets; live OAuth/SDK sync is not yet implemented (`status: not_configured`).

## Actual Test Results
- `npm run typecheck` (`tsc --noEmit`): Passed (`0` errors).
- `npm run lint` (`eslint`): Passed (`0` errors, `1` TanStack Table React Compiler memoization warning).
- `npm test` (`vitest run`): Passed (`14/14` tests in `tests/leadpilot.test.ts`).
- `npx next build --webpack` (with `NEXT_TEST_WASM_DIR`): Passed (`49/49` routes built).
- Secrets scan (`Select-String`): Passed (`0` hardcoded credentials found).
- Playwright local E2E (`npm run test:e2e`): Blocked on this Windows host by Application Control (`spawn UNKNOWN` on `chrome-headless-shell.exe`); configured in `.github/workflows/ci.yml` for Ubuntu CI.

## Deployment Readiness
- **Controlled Demo / Staging on Vercel + Neon:** Ready once `DATABASE_URL`, `AUTH_SECRET`, and `CRON_SECRET` are configured and `npm run db:migrate` is executed against Neon.
- **Public Multi-Tenant SaaS:** Requires completing Ubuntu CI Playwright verification and configuring live Resend/Gemini/Upstash credentials if live AI/email/Redis rate-limiting are enabled.
