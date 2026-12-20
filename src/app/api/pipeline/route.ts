import { NextRequest } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activities, leads, leadStageHistory, pipelineStages } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { triggerWorkflowsForEvent } from "@/lib/services/automation";
import { slugify } from "@/lib/utils";

const MoveLeadSchema = z.object({
  leadId: z.string().uuid(),
  toStageId: z.string().uuid(),
});

const CreateStageSchema = z.object({
  name: z.string().min(2).max(60),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#6366F1"),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");

    const stages = await db
      .select()
      .from(pipelineStages)
      .where(eq(pipelineStages.organizationId, ctx.organization.id))
      .orderBy(asc(pipelineStages.position));

    const orgLeads = await db
      .select({
        id: leads.id,
        firstName: leads.firstName,
        lastName: leads.lastName,
        company: leads.company,
        email: leads.email,
        stageId: leads.stageId,
        qualificationScore: leads.qualificationScore,
        classification: leads.classification,
        priority: leads.priority,
        estimatedValue: leads.estimatedValue,
        sourceName: leads.sourceName,
        nextFollowUpAt: leads.nextFollowUpAt,
        status: leads.status,
      })
      .from(leads)
      .where(and(eq(leads.organizationId, ctx.organization.id), ne(leads.status, "archived")));

    return apiSuccess({ stages, leads: orgLeads });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = await req.json();

    if ("leadId" in body && "toStageId" in body) {
      const parsed = MoveLeadSchema.parse(body);

      const [lead] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.id, parsed.leadId), eq(leads.organizationId, ctx.organization.id)))
        .limit(1);

      if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

      const [targetStage] = await db
        .select()
        .from(pipelineStages)
        .where(
          and(
            eq(pipelineStages.id, parsed.toStageId),
            eq(pipelineStages.organizationId, ctx.organization.id)
          )
        )
        .limit(1);

      if (!targetStage) throw new AppError("Pipeline stage not found", 404, "NOT_FOUND");

      const now = new Date();
      const [updated] = await db
        .update(leads)
        .set({
          stageId: targetStage.id,
          status: targetStage.isWon ? "won" : targetStage.isLost ? "lost" : "active",
          wonAt: targetStage.isWon ? now : lead.wonAt,
          lostAt: targetStage.isLost ? now : lead.lostAt,
          updatedAt: now,
        })
        .where(eq(leads.id, lead.id))
        .returning();

      await db.insert(leadStageHistory).values({
        organizationId: ctx.organization.id,
        leadId: lead.id,
        fromStageId: lead.stageId,
        toStageId: targetStage.id,
        changedById: ctx.user.id,
      });

      await db.insert(activities).values({
        organizationId: ctx.organization.id,
        leadId: lead.id,
        actorId: ctx.user.id,
        type: "stage_changed",
        title: `Moved to "${targetStage.name}"`,
      });

      await triggerWorkflowsForEvent({
        organizationId: ctx.organization.id,
        triggerType: "stage_changed",
        lead: updated,
        actorId: ctx.user.id,
      });

      return apiSuccess({ lead: updated });
    }

    const stageParsed = CreateStageSchema.parse(body);
    const existing = await db
      .select()
      .from(pipelineStages)
      .where(eq(pipelineStages.organizationId, ctx.organization.id));

    const [created] = await db
      .insert(pipelineStages)
      .values({
        organizationId: ctx.organization.id,
        name: stageParsed.name,
        slug: `${slugify(stageParsed.name)}-${Date.now().toString(36).slice(-3)}`,
        color: stageParsed.color,
        position: existing.length + 1,
      })
      .returning();

    return apiSuccess({ stage: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}
