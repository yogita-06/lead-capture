import { NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activities, emailDrafts, scheduledJobs } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { sendApprovedDraft } from "@/lib/services/delivery";

const DraftPatchSchema = z.object({
  subject: z.string().min(1).max(200).optional(),
  body: z.string().min(1).max(5000).optional(),
  action: z.enum(["save", "approve", "schedule", "cancel"]).default("save"),
  scheduledFor: z.string().optional(),
});

async function cancelPendingJobsForDraft(organizationId: string, draftId: string) {
  await db
    .update(scheduledJobs)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(scheduledJobs.organizationId, organizationId),
        eq(scheduledJobs.jobType, "scheduled_email"),
        eq(scheduledJobs.status, "pending"),
        sql`${scheduledJobs.payload}->>'draftId' = ${draftId}`
      )
    );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;
    const body = DraftPatchSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(emailDrafts)
      .where(and(eq(emailDrafts.id, id), eq(emailDrafts.organizationId, ctx.organization.id)))
      .limit(1);

    if (!existing) throw new AppError("Draft not found", 404, "NOT_FOUND");
    if (existing.status === "sent" || existing.status === "sending") {
      throw new AppError(
        "Cannot modify a draft that is already sending or sent",
        409,
        "ALREADY_SENT"
      );
    }

    const now = new Date();
    const updates: Partial<typeof emailDrafts.$inferInsert> = {
      updatedAt: now,
    };

    if (body.subject !== undefined) updates.subject = body.subject;
    if (body.body !== undefined) updates.body = body.body;

    if (body.action === "approve") {
      updates.status = "approved";
      updates.approvedById = ctx.user.id;
      updates.approvedAt = now;

      await db.insert(activities).values({
        organizationId: ctx.organization.id,
        leadId: existing.leadId,
        actorId: ctx.user.id,
        type: "email_approved",
        title: `Approved follow-up draft: "${body.subject ?? existing.subject}"`,
      });
    } else if (body.action === "schedule") {
      // Cancel older pending jobs for this draft before scheduling new one
      await cancelPendingJobsForDraft(ctx.organization.id, existing.id);

      const runAt = body.scheduledFor
        ? new Date(body.scheduledFor)
        : new Date(Date.now() + 3600 * 1000);
      updates.status = "scheduled";
      updates.approvedById = existing.approvedById ?? ctx.user.id;
      updates.approvedAt = existing.approvedAt ?? now;
      updates.scheduledFor = runAt;

      await db
        .insert(scheduledJobs)
        .values({
          organizationId: ctx.organization.id,
          jobType: "scheduled_email",
          payload: { draftId: existing.id, actorId: ctx.user.id },
          runAt,
          idempotencyKey: `sched_email_${existing.id}_${runAt.getTime()}`,
        })
        .onConflictDoNothing();
    } else if (body.action === "cancel") {
      await cancelPendingJobsForDraft(ctx.organization.id, existing.id);
      updates.status = "cancelled";
      updates.scheduledFor = null;
    }

    const [updated] = await db
      .update(emailDrafts)
      .set(updates)
      .where(eq(emailDrafts.id, existing.id))
      .returning();

    return apiSuccess({ draft: updated });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;
    const result = await sendApprovedDraft({
      organizationId: ctx.organization.id,
      draftId: id,
      actorId: ctx.user.id,
    });
    return apiSuccess(result);
  } catch (err) {
    return apiError(err);
  }
}
