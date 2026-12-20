import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  activities,
  appointments,
  auditLogs,
  communications,
  emailDrafts,
  leadNotes,
  leads,
  leadStageHistory,
  pipelineStages,
  qualificationResults,
  tasks,
} from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth, assertUserInOrganization } from "@/lib/auth";
import { triggerWorkflowsForEvent } from "@/lib/services/automation";

const LeadPatchSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(40).nullable().optional(),
  company: z.string().max(140).nullable().optional(),
  website: z.string().max(200).nullable().optional(),
  serviceInterested: z.string().max(140).nullable().optional(),
  budgetRange: z.string().max(100).nullable().optional(),
  estimatedValue: z.number().int().min(0).optional(),
  timeline: z.string().max(100).nullable().optional(),
  message: z.string().max(3000).nullable().optional(),
  stageId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "archived", "won", "lost", "opted_out"]).optional(),
  optedOut: z.boolean().optional(),
  manualScore: z.number().int().min(0).max(100).optional(),
  manualScoreReason: z.string().max(500).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("viewer");
    const { id } = await context.params;

    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, ctx.organization.id)))
      .limit(1);

    if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

    const [qualifications, notes, leadActivities, leadTasks, drafts, comms, meetings, stages] =
      await Promise.all([
        db
          .select()
          .from(qualificationResults)
          .where(eq(qualificationResults.leadId, lead.id))
          .orderBy(desc(qualificationResults.createdAt)),
        db
          .select()
          .from(leadNotes)
          .where(eq(leadNotes.leadId, lead.id))
          .orderBy(desc(leadNotes.createdAt)),
        db
          .select()
          .from(activities)
          .where(eq(activities.leadId, lead.id))
          .orderBy(desc(activities.createdAt)),
        db
          .select()
          .from(tasks)
          .where(eq(tasks.leadId, lead.id))
          .orderBy(desc(tasks.createdAt)),
        db
          .select()
          .from(emailDrafts)
          .where(eq(emailDrafts.leadId, lead.id))
          .orderBy(desc(emailDrafts.createdAt)),
        db
          .select()
          .from(communications)
          .where(eq(communications.leadId, lead.id))
          .orderBy(desc(communications.createdAt)),
        db
          .select()
          .from(appointments)
          .where(eq(appointments.leadId, lead.id))
          .orderBy(desc(appointments.startTime)),
        db
          .select()
          .from(pipelineStages)
          .where(eq(pipelineStages.organizationId, ctx.organization.id)),
      ]);

    return apiSuccess({
      lead,
      latestQualification: qualifications[0] ?? null,
      qualificationHistory: qualifications,
      notes,
      activities: leadActivities,
      tasks: leadTasks,
      drafts,
      communications: comms,
      appointments: meetings,
      stages: stages.sort((a, b) => a.position - b.position),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;
    const body = LeadPatchSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, ctx.organization.id)))
      .limit(1);

    if (!existing) throw new AppError("Lead not found", 404, "NOT_FOUND");

    const now = new Date();
    const updates: Partial<typeof leads.$inferInsert> = {
      updatedAt: now,
    };

    if (body.firstName !== undefined) updates.firstName = body.firstName;
    if (body.lastName !== undefined) updates.lastName = body.lastName;
    if (body.email !== undefined) updates.email = body.email.toLowerCase();
    if (body.phone !== undefined) updates.phone = body.phone;
    if (body.company !== undefined) updates.company = body.company;
    if (body.website !== undefined) updates.website = body.website;
    if (body.serviceInterested !== undefined) updates.serviceInterested = body.serviceInterested;
    if (body.budgetRange !== undefined) updates.budgetRange = body.budgetRange;
    if (body.estimatedValue !== undefined) updates.estimatedValue = body.estimatedValue;
    if (body.timeline !== undefined) updates.timeline = body.timeline;
    if (body.message !== undefined) updates.message = body.message;
    if (body.assignedToId !== undefined) {
      if (body.assignedToId) {
        await assertUserInOrganization(ctx.organization.id, body.assignedToId);
      }
      updates.assignedToId = body.assignedToId;
    }
    if (body.optedOut !== undefined) {
      updates.optedOut = body.optedOut;
      if (body.optedOut) updates.status = "opted_out";
    }
    if (body.status !== undefined) {
      updates.status = body.status;
      if (body.status === "won") updates.wonAt = now;
      if (body.status === "lost") updates.lostAt = now;
    }

    if (body.manualScore !== undefined) {
      updates.qualificationScore = body.manualScore;
      updates.classification =
        body.manualScore >= 78
          ? "hot"
          : body.manualScore >= 55
          ? "warm"
          : body.manualScore >= 35
          ? "cold"
          : "needs_review";
      await db.insert(activities).values({
        organizationId: ctx.organization.id,
        leadId: existing.id,
        actorId: ctx.user.id,
        type: "score_overridden",
        title: `Qualification score manually adjusted to ${body.manualScore}/100`,
        description: body.manualScoreReason || "Manual adjustment by team member",
      });
    }

    let stageChanged = false;
    if (body.stageId && body.stageId !== existing.stageId) {
      const [targetStage] = await db
        .select()
        .from(pipelineStages)
        .where(
          and(
            eq(pipelineStages.id, body.stageId),
            eq(pipelineStages.organizationId, ctx.organization.id)
          )
        )
        .limit(1);

      if (!targetStage) throw new AppError("Target pipeline stage not found", 404, "NOT_FOUND");
      updates.stageId = targetStage.id;
      if (targetStage.isWon) {
        updates.status = "won";
        updates.wonAt = now;
      } else if (targetStage.isLost) {
        updates.status = "lost";
        updates.lostAt = now;
      } else if (existing.status === "won" || existing.status === "lost") {
        updates.status = "active";
      }
      stageChanged = true;

      await db.insert(leadStageHistory).values({
        organizationId: ctx.organization.id,
        leadId: existing.id,
        fromStageId: existing.stageId,
        toStageId: targetStage.id,
        changedById: ctx.user.id,
      });

      await db.insert(activities).values({
        organizationId: ctx.organization.id,
        leadId: existing.id,
        actorId: ctx.user.id,
        type: "stage_changed",
        title: `Moved to stage "${targetStage.name}"`,
      });
    }

    const [updated] = await db
      .update(leads)
      .set(updates)
      .where(and(eq(leads.id, existing.id), eq(leads.organizationId, ctx.organization.id)))
      .returning();

    if (stageChanged) {
      await triggerWorkflowsForEvent({
        organizationId: ctx.organization.id,
        triggerType: "stage_changed",
        lead: updated,
        actorId: ctx.user.id,
      });
    }

    return apiSuccess({ lead: updated });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("admin");
    const { id } = await context.params;

    const [deleted] = await db
      .delete(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, ctx.organization.id)))
      .returning({ id: leads.id });

    if (!deleted) throw new AppError("Lead not found", 404, "NOT_FOUND");

    await db.insert(auditLogs).values({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "lead.deleted",
      entityType: "lead",
      entityId: id,
    });

    return apiSuccess({ deletedId: id });
  } catch (err) {
    return apiError(err);
  }
}
