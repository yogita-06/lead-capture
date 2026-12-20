import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const OnboardingUpdateSchema = z.object({
  step: z.number().int().min(1).max(5),
  completed: z.boolean().optional(),
  name: z.string().min(2).max(120).optional(),
  industry: z.string().max(120).optional(),
  website: z.string().max(200).optional(),
  timezone: z.string().max(80).optional(),
  servicesOffered: z.array(z.string()).max(20).optional(),
  idealCustomer: z.string().max(500).optional(),
  typicalBudget: z.string().max(120).optional(),
  qualificationCriteria: z.string().max(1000).optional(),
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
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, ctx.organization.id))
      .limit(1);
    return apiSuccess({ organization: org });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("admin");
    const body = OnboardingUpdateSchema.parse(await req.json());

    const [updated] = await db
      .update(organizations)
      .set({
        onboardingStep: body.step,
        ...(body.completed !== undefined ? { onboardingCompleted: body.completed } : {}),
        ...(body.name ? { name: body.name } : {}),
        ...(body.industry !== undefined ? { industry: body.industry } : {}),
        ...(body.website !== undefined ? { website: body.website } : {}),
        ...(body.timezone ? { timezone: body.timezone } : {}),
        ...(body.servicesOffered ? { servicesOffered: body.servicesOffered } : {}),
        ...(body.idealCustomer !== undefined ? { idealCustomer: body.idealCustomer } : {}),
        ...(body.typicalBudget !== undefined ? { typicalBudget: body.typicalBudget } : {}),
        ...(body.qualificationCriteria !== undefined
          ? { qualificationCriteria: body.qualificationCriteria }
          : {}),
        ...(body.followUpSettings ? { followUpSettings: body.followUpSettings } : {}),
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, ctx.organization.id))
      .returning();

    return apiSuccess({ organization: updated });
  } catch (err) {
    return apiError(err);
  }
}
