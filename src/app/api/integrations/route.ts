import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, integrationConfigurations } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const ConfigSchema = z.object({
  provider: z.string(),
  config: z.record(z.string(), z.unknown()),
  action: z.enum(["save", "test", "disconnect"]).default("save"),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const rows = await db
      .select()
      .from(integrationConfigurations)
      .where(eq(integrationConfigurations.organizationId, ctx.organization.id));

    return apiSuccess({
      integrations: rows.map((r) => ({
        ...r,
        envConfigured:
          (r.provider === "gemini" && Boolean(process.env.GEMINI_API_KEY)) ||
          (r.provider === "resend" && Boolean(process.env.RESEND_API_KEY)) ||
          (r.provider === "n8n" && Boolean(process.env.N8N_WEBHOOK_URL)) ||
          (r.provider === "google_calendar" && Boolean(process.env.GOOGLE_CLIENT_ID)) ||
          (r.provider === "google_sheets" && Boolean(process.env.GOOGLE_CLIENT_ID)),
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
      return apiSuccess({ integration: updated });
    }

    if (body.action === "test") {
      const hasConfig =
        Object.keys(existing.config).length > 0 ||
        (body.provider === "gemini" && Boolean(process.env.GEMINI_API_KEY)) ||
        (body.provider === "n8n" && Boolean(process.env.N8N_WEBHOOK_URL)) ||
        (body.provider === "resend" && Boolean(process.env.RESEND_API_KEY));

      const status = hasConfig ? "connected" : "not_configured";
      const lastError = hasConfig
        ? null
        : "Missing required API key or endpoint configuration in environment or organization settings.";

      const [updated] = await db
        .update(integrationConfigurations)
        .set({
          status,
          lastTestedAt: now,
          ...(hasConfig ? { lastSuccessAt: now } : {}),
          lastError,
          updatedAt: now,
        })
        .where(eq(integrationConfigurations.id, existing.id))
        .returning();

      return apiSuccess({ integration: updated });
    }

    const [updated] = await db
      .update(integrationConfigurations)
      .set({
        config: body.config,
        status: Object.keys(body.config).length > 0 ? "connected" : "not_configured",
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

    return apiSuccess({ integration: updated });
  } catch (err) {
    return apiError(err);
  }
}
