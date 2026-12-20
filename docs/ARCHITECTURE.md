# LeadPilot AI — Architecture, Security & Commercial Overview

## 1. Backend Architecture
- **Route Handlers (`src/app/api/*`)**: Validate requests with Zod, enforce authentication and minimum RBAC role via `requireAuth()`, and return standardized JSON envelopes (`apiSuccess` / `apiError`).
- **Domain Services (`src/lib/services/*`)**: Encapsulate lead ingestion (`lead-intake.ts`), draft-first email delivery (`delivery.ts`), workflow evaluation (`automation.ts`), and durable job claims (`scheduler.ts`).
- **AI Layer (`src/lib/ai/*`)**: Wraps Google Gemini (`@google/genai`) with per-organization daily usage caps, Zod output validation, untrusted-data delimiters, and deterministic fallbacks.

## 2. Security & Tenant Isolation
- Every query filters by `ctx.organization.id` derived from the verified server-side session.
- Secrets (`AUTH_SECRET`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `N8N_WEBHOOK_SECRET`) are never exposed to client bundles and are redacted in structured server logs (`src/lib/logger.ts`).
- Demo organizations (`isDemo: true`) are isolated from private customer workspaces and safely simulate external email, webhook, and calendar operations.

## 3. Known Limitations
- Production scheduled job execution requires an external cron trigger (e.g., Vercel Cron or GitHub Actions) calling `POST /api/cron/process-jobs` with `Authorization: Bearer $CRON_SECRET`.
- Google Calendar and Google Sheets OAuth require configuring `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the target deployment environment.

## 4. 90-Second Demo Script
1. **0:00–0:15**: Open `/` and highlight the hero, theme toggle (Light/Dark), and interactive 6-step workflow preview.
2. **0:15–0:30**: Click **Try Live Demo** to enter the isolated Apex Digital Studio workspace with 72 seeded leads.
3. **0:30–0:50**: Click **New Lead**, submit an inquiry, and show instant AI qualification score + breakdown.
4. **0:50–1:10**: Generate a personalized follow-up draft, edit/approve it, and trigger a simulated send.
5. **1:10–1:30**: Drag the lead across the Kanban Pipeline and show the live Executive Overview KPIs updating.
