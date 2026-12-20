import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { organizations, webhookEvents } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { hashToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { ingestLead } from "@/lib/services/lead-intake";

const WebhookLeadSchema = z.object({
  organizationSlug: z.string().min(1),
  name: z.string().min(1).optional(),
  firstName: z.string().min(1).optional(),
  lastName: z.string().optional(),
  email: z.string().email(),
  phone: z.string().optional(),
  company: z.string().optional(),
  job_title: z.string().optional(),
  service: z.string().optional(),
  use_case: z.string().optional(),
  budget: z.string().optional(),
  timeline: z.string().optional(),
  source: z.string().optional(),
  consentGiven: z.boolean().optional(),
});

function timingSafeMatch(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr);
  const b = Buffer.from(bStr);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await checkRateLimit(`webhook:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      throw new AppError("Webhook rate limit exceeded", 429, "RATE_LIMITED");
    }

    const providedSecret = req.headers.get("x-webhook-secret")?.trim() || "";
    if (!providedSecret) {
      throw new AppError(
        "Missing x-webhook-secret authentication header",
        401,
        "MISSING_WEBHOOK_SECRET"
      );
    }

    const rawBody = await req.json();
    const body = WebhookLeadSchema.parse(rawBody);

    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, body.organizationSlug))
      .limit(1);

    if (!org) {
      throw new AppError("Invalid webhook credentials or organization", 401, "WEBHOOK_UNAUTHORIZED");
    }

    // Organization-specific webhook authorization
    let authorized = false;
    if (org.webhookSecretHash) {
      const providedHash = hashToken(providedSecret);
      authorized = timingSafeMatch(providedHash, org.webhookSecretHash);
    } else if (
      process.env.N8N_WEBHOOK_SECRET?.trim() &&
      process.env.ALLOW_SHARED_WEBHOOK_SECRET === "true"
    ) {
      authorized = timingSafeMatch(providedSecret, process.env.N8N_WEBHOOK_SECRET.trim());
    }

    if (!authorized) {
      throw new AppError("Invalid organization webhook secret", 401, "INVALID_WEBHOOK_SECRET");
    }

    const idempotencyKey =
      req.headers.get("x-idempotency-key")?.trim() ||
      crypto.createHash("sha256").update(JSON.stringify(rawBody)).digest("hex");

    const [existingEvent] = await db
      .select()
      .from(webhookEvents)
      .where(
        and(
          eq(webhookEvents.organizationId, org.id),
          eq(webhookEvents.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);

    if (existingEvent) {
      return apiSuccess({
        status: "duplicate_ignored",
        idempotencyKey,
      });
    }

    const nameParts = (body.name || "").trim().split(/\s+/);
    const firstName = body.firstName || nameParts[0] || "Lead";
    const lastName = body.lastName || nameParts.slice(1).join(" ");

    const result = await ingestLead({
      organizationId: org.id,
      firstName,
      lastName,
      email: body.email,
      phone: body.phone,
      company: body.company,
      jobTitle: body.job_title,
      serviceInterested: body.service,
      budgetRange: body.budget,
      timeline: body.timeline,
      message: body.use_case,
      sourceName: body.source || "n8n Webhook",
      consentGiven: body.consentGiven ?? false,
      idempotencyKey,
    });

    await db.insert(webhookEvents).values({
      organizationId: org.id,
      source: body.source || "n8n",
      idempotencyKey,
      payload: { email: body.email, source: body.source ?? "n8n" },
      status: "processed",
    });

    return apiSuccess(
      {
        status: "processed",
        leadId: result.lead.id,
        score: result.lead.qualificationScore,
        classification: result.lead.classification,
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
