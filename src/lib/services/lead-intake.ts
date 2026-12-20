import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  leads,
  notifications,
  organizations,
  pipelineStages,
  qualificationResults,
} from "@/db/schema";
import { qualifyLead } from "@/lib/ai/qualification";
import { triggerWorkflowsForEvent } from "./automation";

export interface CreateLeadInput {
  organizationId: string;
  actorId?: string | null;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  website?: string | null;
  jobTitle?: string | null;
  serviceInterested?: string | null;
  budgetRange?: string | null;
  estimatedValue?: number;
  timeline?: string | null;
  message?: string | null;
  sourceName?: string;
  consentGiven?: boolean;
  assignedToId?: string | null;
  idempotencyKey?: string | null;
}

export async function ingestLead(input: CreateLeadInput) {
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, input.organizationId))
    .limit(1);

  if (!org) {
    throw new Error("Organization not found");
  }

  // Idempotency check
  if (input.idempotencyKey) {
    const [existingIdem] = await db
      .select()
      .from(leads)
      .where(
        and(
          eq(leads.organizationId, input.organizationId),
          eq(leads.idempotencyKey, input.idempotencyKey)
        )
      )
      .limit(1);
    if (existingIdem) {
      return { lead: existingIdem, duplicate: true, idempotentHit: true };
    }
  }

  // Duplicate email check within organization
  const normalizedEmail = input.email.trim().toLowerCase();
  const [duplicateEmail] = await db
    .select()
    .from(leads)
    .where(
      and(
        eq(leads.organizationId, input.organizationId),
        sql`lower(${leads.email}) = ${normalizedEmail}`
      )
    )
    .limit(1);

  const stages = await db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.organizationId, input.organizationId));

  const newStage = stages.sort((a, b) => a.position - b.position)[0];
  const qualifiedStage = stages.find((s) => s.slug === "qualified") ?? newStage;

  const qualification = await qualifyLead({
    organizationId: input.organizationId,
    userId: input.actorId,
    firstName: input.firstName.trim(),
    lastName: input.lastName?.trim(),
    email: normalizedEmail,
    phone: input.phone,
    company: input.company,
    website: input.website,
    jobTitle: input.jobTitle,
    serviceInterested: input.serviceInterested,
    budgetRange: input.budgetRange,
    timeline: input.timeline,
    message: input.message,
    servicesOffered: org.servicesOffered,
    idealCustomer: org.idealCustomer,
    scoringWeights: org.scoringWeights,
    aiModel: org.aiProviderConfig.model,
    dailyCap: org.aiProviderConfig.dailyRequestCap,
  });

  const targetStage =
    qualification.score >= 60 && qualifiedStage ? qualifiedStage : newStage;

  const priority =
    qualification.score >= 75
      ? "high"
      : qualification.score >= 50
      ? "medium"
      : "low";

  const [createdLead] = await db
    .insert(leads)
    .values({
      organizationId: input.organizationId,
      stageId: targetStage?.id ?? null,
      assignedToId: input.assignedToId ?? null,
      firstName: input.firstName.trim(),
      lastName: (input.lastName ?? "").trim(),
      email: normalizedEmail,
      phone: input.phone ?? null,
      company: input.company ?? null,
      website: input.website ?? null,
      jobTitle: input.jobTitle ?? null,
      serviceInterested: qualification.relevantService ?? input.serviceInterested ?? null,
      budgetRange: input.budgetRange ?? null,
      estimatedValue: input.estimatedValue ?? estimateValueFromBudget(input.budgetRange),
      timeline: input.timeline ?? null,
      message: input.message ?? null,
      sourceName: input.sourceName ?? "manual",
      qualificationScore: qualification.score,
      classification: qualification.classification,
      priority,
      status: "active",
      consentGiven: input.consentGiven ?? true,
      nextFollowUpAt: new Date(Date.now() + 24 * 3600 * 1000),
      idempotencyKey: input.idempotencyKey ?? null,
    })
    .returning();

  await db.insert(qualificationResults).values({
    organizationId: input.organizationId,
    leadId: createdLead.id,
    score: qualification.score,
    classification: qualification.classification,
    requirementSummary: qualification.requirementSummary,
    relevantService: qualification.relevantService,
    buyingSignals: qualification.buyingSignals,
    missingInformation: qualification.missingInformation,
    recommendedNextAction: qualification.recommendedNextAction,
    confidence: qualification.confidence,
    suggestedFollowUpDraft: qualification.suggestedFollowUpDraft,
    scoreBreakdown: qualification.scoreBreakdown,
    providerUsed: qualification.providerUsed,
  });

  await db.insert(activities).values([
    {
      organizationId: input.organizationId,
      leadId: createdLead.id,
      actorId: input.actorId ?? null,
      type: "lead_created",
      title: `Lead captured via ${createdLead.sourceName}`,
      description: duplicateEmail
        ? `Note: existing lead with email ${normalizedEmail} detected.`
        : `Created ${createdLead.firstName} ${createdLead.lastName}`.trim(),
    },
    {
      organizationId: input.organizationId,
      leadId: createdLead.id,
      actorId: input.actorId ?? null,
      type: "qualified",
      title: `Qualification completed: ${qualification.score}/100 (${qualification.classification})`,
      description: qualification.recommendedNextAction,
    },
  ]);

  if (qualification.score >= 70) {
    await db.insert(notifications).values({
      organizationId: input.organizationId,
      type: "new_qualified_lead",
      title: `New ${qualification.classification} lead (${qualification.score}/100)`,
      message: `${createdLead.firstName} ${createdLead.lastName} from ${createdLead.company ?? "Direct"} via ${createdLead.sourceName}`,
      href: `/app/leads/${createdLead.id}`,
    });
  }

  await triggerWorkflowsForEvent({
    organizationId: input.organizationId,
    triggerType: "lead_captured",
    lead: createdLead,
    actorId: input.actorId,
  });

  await triggerWorkflowsForEvent({
    organizationId: input.organizationId,
    triggerType: "qualification_completed",
    lead: createdLead,
    actorId: input.actorId,
  });

  return {
    lead: createdLead,
    qualification,
    duplicate: Boolean(duplicateEmail),
    idempotentHit: false,
  };
}

function estimateValueFromBudget(budget?: string | null): number {
  if (!budget) return 3500;
  const b = budget.toLowerCase();
  if (b.includes("35,000") || b.includes("50,000")) return 35000;
  if (b.includes("15,000") || b.includes("25,000")) return 20000;
  if (b.includes("8,000") || b.includes("10,000")) return 10000;
  if (b.includes("3,000") || b.includes("5,000")) return 5000;
  if (b.includes("1,500") || b.includes("2,000")) return 2500;
  return 3500;
}
