import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activities, emailDrafts, leads, organizations, pipelineStages } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { generateFollowUpDraft } from "@/lib/ai/followup";

const GenerateDraftSchema = z.object({
  leadId: z.string().uuid(),
  draftType: z
    .enum([
      "initial_response",
      "follow_up",
      "proposal_reminder",
      "meeting_reminder",
      "re_engagement",
      "final_follow_up",
    ])
    .default("initial_response"),
  tone: z.enum(["consultative", "executive", "friendly", "concise"]).default("consultative"),
  length: z.enum(["short", "medium", "detailed"]).default("medium"),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const status = req.nextUrl.searchParams.get("status");

    const conditions = [eq(emailDrafts.organizationId, ctx.organization.id)];
    if (status && status !== "all") {
      conditions.push(eq(emailDrafts.status, status as typeof emailDrafts.status._.data));
    }

    const rows = await db
      .select({
        id: emailDrafts.id,
        leadId: emailDrafts.leadId,
        subject: emailDrafts.subject,
        body: emailDrafts.body,
        tone: emailDrafts.tone,
        status: emailDrafts.status,
        deliveryMode: emailDrafts.deliveryMode,
        scheduledFor: emailDrafts.scheduledFor,
        approvedAt: emailDrafts.approvedAt,
        sentAt: emailDrafts.sentAt,
        failureReason: emailDrafts.failureReason,
        createdAt: emailDrafts.createdAt,
        leadFirstName: leads.firstName,
        leadLastName: leads.lastName,
        leadEmail: leads.email,
        leadCompany: leads.company,
      })
      .from(emailDrafts)
      .innerJoin(leads, eq(emailDrafts.leadId, leads.id))
      .where(and(...conditions))
      .orderBy(desc(emailDrafts.createdAt));

    return apiSuccess({ drafts: rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = GenerateDraftSchema.parse(await req.json());

    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, body.leadId), eq(leads.organizationId, ctx.organization.id)))
      .limit(1);

    if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, ctx.organization.id))
      .limit(1);

    let stageName: string | null = null;
    if (lead.stageId) {
      const [stage] = await db
        .select({ name: pipelineStages.name })
        .from(pipelineStages)
        .where(eq(pipelineStages.id, lead.stageId))
        .limit(1);
      stageName = stage?.name ?? null;
    }

    const generated = await generateFollowUpDraft({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      organizationName: org?.name ?? ctx.organization.name,
      senderName: ctx.user.name,
      lead: {
        firstName: lead.firstName,
        lastName: lead.lastName,
        company: lead.company,
        serviceInterested: lead.serviceInterested,
        budgetRange: lead.budgetRange,
        timeline: lead.timeline,
        message: lead.message,
        stageName,
      },
      draftType: body.draftType,
      tone: body.tone,
      length: body.length,
      aiModel: org?.aiProviderConfig.model,
    });

    const [draft] = await db
      .insert(emailDrafts)
      .values({
        organizationId: ctx.organization.id,
        leadId: lead.id,
        createdById: ctx.user.id,
        subject: generated.subject,
        body: generated.body,
        tone: body.tone,
        status: "draft",
        deliveryMode: "simulated",
      })
      .returning();

    await db.insert(activities).values({
      organizationId: ctx.organization.id,
      leadId: lead.id,
      actorId: ctx.user.id,
      type: "draft_generated",
      title: `Generated ${body.draftType.replaceAll("_", " ")} draft`,
      description: `Subject: ${generated.subject} (${generated.providerUsed})`,
    });

    return apiSuccess(
      {
        draft,
        subjectAlternatives: generated.subjectAlternatives,
        providerUsed: generated.providerUsed,
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
