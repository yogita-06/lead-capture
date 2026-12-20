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

  // Idempotency check before qualification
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

  let createdLead: typeof leads.$inferSelect;
  try {
    createdLead = await db.transaction(async (tx) => {
      const [inserted] = await tx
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
          consentGiven: input.consentGiven ?? false,
          nextFollowUpAt: new Date(Date.now() + 24 * 3600 * 1000),
          idempotencyKey: input.idempotencyKey ?? null,
        })
        .returning();

      await tx.insert(qualificationResults).values({
        organizationId: input.organizationId,
        leadId: inserted.id,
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

      await tx.insert(activities).values([
        {
          organizationId: input.organizationId,
          leadId: inserted.id,
          actorId: input.actorId ?? null,
          type: "lead_created",
          title: `Lead captured via ${inserted.sourceName}`,
          description: duplicateEmail
            ? `Note: existing lead with email ${normalizedEmail} detected.`
            : `Created ${inserted.firstName} ${inserted.lastName}`.trim(),
        },
        {
          organizationId: input.organizationId,
          leadId: inserted.id,
          actorId: input.actorId ?? null,
          type: "qualified",
          title: `Qualification completed: ${qualification.score}/100 (${qualification.classification})`,
          description: qualification.recommendedNextAction,
        },
      ]);

      if (qualification.score >= 70) {
        await tx.insert(notifications).values({
          organizationId: input.organizationId,
          type: "new_qualified_lead",
          title: `New ${qualification.classification} lead (${qualification.score}/100)`,
          message: `${inserted.firstName} ${inserted.lastName} from ${inserted.company ?? "Direct"} via ${inserted.sourceName}`,
          href: `/app/leads/${inserted.id}`,
        });
      }

      return inserted;
    });
  } catch (err: unknown) {
    // Handle concurrent duplicate idempotencyKey race condition (PostgreSQL unique violation 23505)
    const errObj = err as { code?: string; cause?: { code?: string } };
    const code = errObj?.code ?? errObj?.cause?.code;
    if (code === "23505" && input.idempotencyKey) {
      const [existing] = await db
        .select()
        .from(leads)
        .where(
          and(
            eq(leads.organizationId, input.organizationId),
            eq(leads.idempotencyKey, input.idempotencyKey)
          )
        )
        .limit(1);
      if (existing) {
        return { lead: existing, duplicate: true, idempotentHit: true };
      }
    }
    throw err;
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
  if (!budget || budget.trim().length === 0) return 0;
  const b = budget.toLowerCase();
  if (b.includes("35,000") || b.includes("50,000")) return 35000;
  if (b.includes("15,000") || b.includes("25,000")) return 20000;
  if (b.includes("8,000") || b.includes("10,000")) return 10000;
  if (b.includes("3,000") || b.includes("5,000")) return 5000;
  if (b.includes("1,500") || b.includes("2,000")) return 2500;
  return 0;
}
