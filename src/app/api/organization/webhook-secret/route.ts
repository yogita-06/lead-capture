import { eq } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "@/db";
import { auditLogs, organizations } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { hashToken, requireAuth } from "@/lib/auth";

export async function POST() {
  try {
    const ctx = await requireAuth("admin");
    const rawSecret = `lp_wh_${crypto.randomBytes(24).toString("hex")}`;
    const secretHash = hashToken(rawSecret);

    await db
      .update(organizations)
      .set({ webhookSecretHash: secretHash, updatedAt: new Date() })
      .where(eq(organizations.id, ctx.organization.id));

    await db.insert(auditLogs).values({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "organization.webhook_secret_rotated",
      entityType: "organization",
      entityId: ctx.organization.id,
    });

    return apiSuccess({ webhookSecret: rawSecret }, 201);
  } catch (err) {
    return apiError(err);
  }
}
