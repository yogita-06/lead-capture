import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, leads, organizations, qualificationResults } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { qualifyLead } from "@/lib/ai/qualification";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;

    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, ctx.organization.id)))
      .limit(1);

    if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, ctx.organization.id))
      .limit(1);

    if (!org) throw new AppError("Organization not found", 404, "NOT_FOUND");

    const result = await qualifyLead({
      organizationId: org.id,
      userId: ctx.user.id,
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email,
      phone: lead.phone,
      company: lead.company,
      website: lead.website,
      jobTitle: lead.jobTitle,
      serviceInterested: lead.serviceInterested,
      budgetRange: lead.budgetRange,
      timeline: lead.timeline,
      message: lead.message,
      servicesOffered: org.servicesOffered,
      idealCustomer: org.idealCustomer,
      scoringWeights: org.scoringWeights,
      aiModel: org.aiProviderConfig.model,
      dailyCap: org.aiProviderConfig.dailyRequestCap,
    });

    const [updatedLead] = await db
      .update(leads)
      .set({
        qualificationScore: result.score,
        classification: result.classification,
        priority: result.score >= 75 ? "high" : result.score >= 50 ? "medium" : "low",
        updatedAt: new Date(),
      })
      .where(eq(leads.id, lead.id))
      .returning();

    const [savedQualification] = await db
      .insert(qualificationResults)
      .values({
        organizationId: org.id,
        leadId: lead.id,
        score: result.score,
        classification: result.classification,
        requirementSummary: result.requirementSummary,
        relevantService: result.relevantService,
        buyingSignals: result.buyingSignals,
        missingInformation: result.missingInformation,
        recommendedNextAction: result.recommendedNextAction,
        confidence: result.confidence,
        suggestedFollowUpDraft: result.suggestedFollowUpDraft,
        scoreBreakdown: result.scoreBreakdown,
        providerUsed: result.providerUsed,
      })
      .returning();

    await db.insert(activities).values({
      organizationId: org.id,
      leadId: lead.id,
      actorId: ctx.user.id,
      type: "qualified",
      title: `Re-qualified: ${result.score}/100 (${result.classification})`,
      description: `Provider: ${result.providerUsed}`,
    });

    return apiSuccess({ lead: updatedLead, qualification: savedQualification });
  } catch (err) {
    return apiError(err);
  }
}
