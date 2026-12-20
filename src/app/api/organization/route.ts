import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, organizations } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const OrgPatchSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  industry: z.string().max(120).optional(),
  website: z.string().max(200).optional(),
  timezone: z.string().max(80).optional(),
  brandAccentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  scoringWeights: z
    .object({
      serviceSuitability: z.number().int().min(0).max(100),
      purchaseIntent: z.number().int().min(0).max(100),
      budgetSuitability: z.number().int().min(0).max(100),
      urgency: z.number().int().min(0).max(100),
      contactCompleteness: z.number().int().min(0).max(100),
    })
    .optional(),
  followUpSettings: z
    .object({
      defaultDelayHours: z.number().int().min(1).max(168),
      requireHumanApproval: z.boolean(),
      dailySendingLimit: z.number().int().min(1).max(1000),
      preferredTone: z.string(),
      businessHoursStart: z.string(),
      businessHoursEnd: z.string(),
    })
    .optional(),
  aiProviderConfig: z
    .object({
      provider: z.string(),
      model: z.string(),
      dailyRequestCap: z.number().int().min(10).max(10000),
    })
    .optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, ctx.organization.id))
      .limit(1);
    return apiSuccess({ organization: org, role: ctx.role });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("admin");
    const body = OrgPatchSchema.parse(await req.json());

    const [updated] = await db
      .update(organizations)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, ctx.organization.id))
      .returning();

    await db.insert(auditLogs).values({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "organization.updated",
      entityType: "organization",
      entityId: ctx.organization.id,
      metadata: { fields: Object.keys(body) },
    });

    return apiSuccess({ organization: updated });
  } catch (err) {
    return apiError(err);
  }
}
