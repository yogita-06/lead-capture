import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, integrationConfigurations, organizations } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const ConfigSchema = z.object({
  provider: z.string(),
  config: z.record(z.string(), z.unknown()).default({}),
  action: z.enum(["save", "test", "disconnect"]).default("save"),
});

const SENSITIVE_KEY_PATTERN = /(key|secret|token|password|credential)/i;

function sanitizeIntegrationConfig(config: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(config)) {
    if (SENSITIVE_KEY_PATTERN.test(k) && typeof v === "string" && v.length > 0) {
      safe[k] = v.length > 4 ? `••••${v.slice(-4)}` : "••••";
    } else {
      safe[k] = v;
    }
  }
  return safe;
}

async function runLiveProviderTest(
  provider: string,
  config: Record<string, unknown>,
  isDemo: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (isDemo) {
    return {
      ok: false,
      error: "Live external connection tests are disabled in Demo Mode. Deploy with your own credentials to test.",
    };
  }

  try {
    if (provider === "gemini") {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) return { ok: false, error: "GEMINI_API_KEY is not configured in environment." };
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!res.ok) return { ok: false, error: `Gemini API returned HTTP ${res.status}` };
      return { ok: true };
    }

    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY?.trim();
      if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not configured in environment." };
      const res = await fetch("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return { ok: false, error: `Resend API returned HTTP ${res.status}` };
      return { ok: true };
    }

    if (provider === "n8n") {
      const url = (typeof config.webhookUrl === "string" && config.webhookUrl.trim()) || process.env.N8N_WEBHOOK_URL?.trim();
      if (!url) return { ok: false, error: "No n8n webhook URL configured." };
      const res = await fetch(url, {
        method: "HEAD",
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok && res.status !== 405) {
        return { ok: false, error: `n8n endpoint returned HTTP ${res.status}` };
      }
      return { ok: true };
    }

    return {
      ok: false,
      error: `Live OAuth/API verification for ${provider} is not configured in this deployment.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Connection test failed",
    };
  }
}

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const rows = await db
      .select()
      .from(integrationConfigurations)
      .where(eq(integrationConfigurations.organizationId, ctx.organization.id));

    return apiSuccess({
      integrations: rows.map((r) => ({
        id: r.id,
        provider: r.provider,
        status: r.status,
        config: sanitizeIntegrationConfig(r.config),
        lastTestedAt: r.lastTestedAt,
        lastSuccessAt: r.lastSuccessAt,
        lastError: r.lastError,
        updatedAt: r.updatedAt,
        envConfigured:
          !ctx.organization.isDemo &&
          ((r.provider === "gemini" && Boolean(process.env.GEMINI_API_KEY?.trim())) ||
            (r.provider === "resend" && Boolean(process.env.RESEND_API_KEY?.trim())) ||
            (r.provider === "n8n" && Boolean(process.env.N8N_WEBHOOK_URL?.trim())) ||
            (r.provider === "google_calendar" && Boolean(process.env.GOOGLE_CLIENT_ID?.trim())) ||
            (r.provider === "google_sheets" && Boolean(process.env.GOOGLE_CLIENT_ID?.trim()))),
      })),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("admin");
    const body = ConfigSchema.parse(await req.json());

    const [org] = await db
      .select({ isDemo: organizations.isDemo })
      .from(organizations)
      .where(eq(organizations.id, ctx.organization.id))
      .limit(1);

    const [existing] = await db
      .select()
      .from(integrationConfigurations)
      .where(
        and(
          eq(integrationConfigurations.organizationId, ctx.organization.id),
          eq(integrationConfigurations.provider, body.provider)
        )
      )
      .limit(1);

    if (!existing) throw new AppError("Integration provider not found", 404, "NOT_FOUND");

    const now = new Date();
    if (body.action === "disconnect") {
      const [updated] = await db
        .update(integrationConfigurations)
        .set({
          status: "not_configured",
          config: {},
          lastError: null,
          updatedAt: now,
        })
        .where(eq(integrationConfigurations.id, existing.id))
        .returning();
      return apiSuccess({
        integration: { ...updated, config: sanitizeIntegrationConfig(updated.config) },
      });
    }

    if (body.action === "test") {
      const testRes = await runLiveProviderTest(
        body.provider,
        existing.config,
        Boolean(org?.isDemo)
      );

      const status = testRes.ok ? "connected" : "error";
      const [updated] = await db
        .update(integrationConfigurations)
        .set({
          status,
          lastTestedAt: now,
          ...(testRes.ok ? { lastSuccessAt: now } : {}),
          lastError: testRes.ok ? null : (testRes.error ?? "Connection test failed"),
          updatedAt: now,
        })
        .where(eq(integrationConfigurations.id, existing.id))
        .returning();

      return apiSuccess({
        integration: { ...updated, config: sanitizeIntegrationConfig(updated.config) },
      });
    }

    // Never mark "connected" just because a configuration value was saved; require explicit test!
    const hasValues = Object.values(body.config).some((v) => String(v ?? "").trim().length > 0);
    const [updated] = await db
      .update(integrationConfigurations)
      .set({
        config: body.config,
        status: hasValues ? "configured_untested" : "not_configured",
        lastError: null,
        updatedAt: now,
      })
      .where(eq(integrationConfigurations.id, existing.id))
      .returning();

    await db.insert(auditLogs).values({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "integration.updated",
      entityType: "integration",
      entityId: body.provider,
    });

    return apiSuccess({
      integration: { ...updated, config: sanitizeIntegrationConfig(updated.config) },
    });
  } catch (err) {
    return apiError(err);
  }
}
