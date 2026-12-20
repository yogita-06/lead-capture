# Deployment & Rollback Guide

## 1. Prerequisites
- A **Neon PostgreSQL** database (`DATABASE_URL`).
- A **Vercel** project connected to your GitHub repository.
- Required environment variables configured in Vercel:
  - `DATABASE_URL` (Neon pooled/direct connection string)
  - `AUTH_SECRET` (32+ random characters, e.g. `openssl rand -base64 32`)
  - `CRON_SECRET` (16+ random characters for Vercel Cron `/api/cron/process-jobs`)
  - `NEXT_PUBLIC_APP_URL` (your production HTTPS URL)
  - `ALLOW_PUBLIC_REGISTRATION` (`false` for portfolio/controlled deployment, or set `REGISTRATION_INVITE_CODE`)
  - Optional: `GEMINI_API_KEY`, `RESEND_API_KEY`, `N8N_WEBHOOK_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

## 2. Database Migration (Fresh Neon DB)
Run Drizzle migrations against your Neon database before or during release:
```bash
DATABASE_URL="postgresql://..." npm run db:migrate
```
Optionally seed the template demo form (`apex-digital-demo`):
```bash
DATABASE_URL="postgresql://..." npm run db:seed
```

## 3. Vercel Cron Configuration
`vercel.json` configures Vercel Cron to invoke `GET /api/cron/process-jobs` daily (`0 0 * * *` — compatible with both Hobby and Pro plans). On Vercel Pro, you can increase the cadence to `*/15 * * * *`. Vercel automatically sends `Authorization: Bearer $CRON_SECRET`.

## 4. Health Check
Verify deployment health at `GET /api/health`. Expected `200 OK`:
```json
{ "ok": true, "status": "healthy", "database": "connected" }
```

## 5. Rollback Procedure
1. **Application Rollback**: In Vercel Dashboard → Deployments, select the previous verified production deployment and click **Promote to Production** (or run `vercel rollback`).
2. **Database Rollback**: Because migrations in `drizzle/` are additive (`0000_*`, `0001_*`), take a Neon branch snapshot before applying migrations so you can restore the pre-migration Neon branch instantly if needed.
