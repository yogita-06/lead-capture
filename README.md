# LeadPilot AI

> **Capture every opportunity. Qualify smarter. Follow up faster.**

LeadPilot AI is a multi-tenant AI Lead Capture, Qualification, Sales Pipeline, and Follow-up Automation SaaS platform built with Next.js App Router, TypeScript, Tailwind CSS, Drizzle ORM, PostgreSQL (Neon / PGlite), and Google Gemini.

---

## Key Features (Implemented)

- **Public Marketing Website & Interactive Demo (`/`)**: Hero with React Bits animations (`Aurora`, `BlurText`, `Magnet`, `SpotlightCard`), interactive 6-step workflow preview, capabilities, industries, inquiry-based pricing, and accessible FAQ.
- **Multi-Tenant Authentication & RBAC (`/login`, `/register`, `/onboarding`)**: Bcrypt password hashing, signed HttpOnly JWT sessions, organization isolation, and server-enforced roles (`owner`, `admin`, `sales_rep`, `viewer`).
- **Unified Lead Capture**:
  - Manual lead creation modal
  - Embeddable public lead forms (`/forms/[slug]`) with honeypot spam protection and rate limiting
  - Authenticated webhook ingestion (`POST /api/webhooks/leads`) with `x-webhook-secret` & `x-idempotency-key` replay protection
  - CSV bulk import with validation and duplicate detection
- **AI Lead Qualification Engine**: Configurable organization scoring weights paired with Google Gemini structured JSON output (with Zod validation, prompt-injection delimiters, and deterministic fallback).
- **CRM & Visual Sales Pipeline (`/app/leads`, `/app/leads/[id]`, `/app/pipeline`)**: Server-paginated TanStack Table, lead detail workspace (Overview, Activity, Communications, Notes, Tasks, AI Insights), and `@dnd-kit` drag-and-drop + keyboard-accessible Kanban board.
- **Draft-First Follow-up Automation (`/app/inbox`, `/app/sequences`, `/app/workflows`, `/app/templates`)**: AI draft generation, human approval workflow, durable `scheduled_jobs` runner, stop conditions, and authenticated n8n webhook triggers.
- **AI Sales Assistant (`/app/assistant`)**: Organization-scoped read-only analytics assistant backed by real database queries.
- **Analytics, Appointments, Integrations & Settings**: Recharts dashboards, conflict-checked appointments, live integration status cards, and Light/Dark/System themes.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons, Recharts, TanStack Table v8, dnd-kit, Motion, next-themes
- **Backend & DB**: Next.js Route Handlers, Drizzle ORM, Neon PostgreSQL (`@neondatabase/serverless`) with automatic local PGlite fallback (`@electric-sql/pglite`), Zod
- **AI**: Google Gemini (`@google/genai`) with deterministic fallback
- **Testing & CI**: Vitest, Playwright, ESLint, GitHub Actions

---

## Local Setup

```bash
npm install
cp .env.example .env
```

> **Windows Note:** If Windows Application Control blocks native `@next/swc-win32-x64-msvc`, set `NEXT_TEST_WASM_DIR` to `node_modules\@next\swc-wasm-nodejs` before running Next.js commands:
> ```powershell
> $env:NEXT_TEST_WASM_DIR="$PWD\node_modules\@next\swc-wasm-nodejs"
> npm run dev
> ```

### Database & Demo Seed

- If `DATABASE_URL` is omitted, LeadPilot AI automatically initializes a local PostgreSQL database in `.data/pglite` using the Drizzle SQL migrations in `drizzle/`.
- For Neon PostgreSQL in production, set `DATABASE_URL` and run:
  ```bash
  npm run db:migrate
  npm run db:seed
  ```

### Verified Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Neon PostgreSQL migrations, Vercel Cron configuration, required environment variables, and rollback procedures, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the 90-second demonstration script and security architecture.

### Known Limitations
- Google Calendar, Google Sheets, and HubSpot OAuth/API sync are not yet implemented and remain in `not_configured` state.
- On Windows hosts with Application Control blocking native `.node` or headless Chromium binaries, use `NEXT_TEST_WASM_DIR="$PWD\node_modules\@next\swc-wasm-nodejs"` with `npx next build --webpack` and run Playwright E2E in Ubuntu CI (`.github/workflows/ci.yml`).

---

## Repository Structure

```text
src/
  app/
    api/          # Route handlers (auth, leads, pipeline, drafts, sequences, workflows, webhooks, analytics)
    app/          # Authenticated workspace pages (overview, leads, pipeline, inbox, sequences, workflows, etc.)
    forms/[slug]/ # Public embeddable lead capture forms
    docs/         # Public product & API documentation
    login/        # Sign-in & 1-click demo entry
    register/     # Account & organization registration
    onboarding/   # 5-step onboarding wizard
  components/
    reactbits/    # React Bits-inspired motion & UI components
    marketing/    # Interactive demo preview
    ui/           # Reusable theme-aware primitives
  db/
    schema.ts     # 33-table normalized Drizzle PostgreSQL schema
    index.ts      # Neon / PGlite database client
    bootstrap.ts  # Idempotent schema bootstrap for local PGlite
    seed.ts       # Fictional demo workspace seeder (72 leads)
  lib/
    ai/           # Gemini provider abstraction, qualification, follow-ups, assistant
    services/     # Lead intake, delivery, automation, scheduler
tests/            # Vitest unit/integration tests & Playwright E2E tests
drizzle/          # Generated PostgreSQL SQL migrations
docs/             # Architecture, security, and commercial documentation
```
