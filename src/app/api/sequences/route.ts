import { NextRequest } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  followUpSequences,
  leads,
  scheduledJobs,
  sequenceEnrollments,
  sequenceSteps,
} from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const CreateSequenceSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  steps: z
    .array(
      z.object({
        delayDays: z.number().int().min(0).max(90),
        subjectOverride: z.string().min(1).max(200),
        bodyOverride: z.string().min(1).max(4000),
        conditionType: z.string().default("if_no_reply"),
      })
    )
    .min(1)
    .max(10),
});

const SequenceActionSchema = z.object({
  action: z.enum(["toggle", "enroll"]),
  sequenceId: z.string().uuid(),
  isActive: z.boolean().optional(),
  leadId: z.string().uuid().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const seqs = await db
      .select()
      .from(followUpSequences)
      .where(eq(followUpSequences.organizationId, ctx.organization.id))
      .orderBy(desc(followUpSequences.createdAt));

    const seqIds = seqs.map((s) => s.id);
    const allSteps =
      seqIds.length > 0
        ? await db.select().from(sequenceSteps).where(inArray(sequenceSteps.sequenceId, seqIds))
        : [];
    const enrollments = await db
      .select({
        id: sequenceEnrollments.id,
        sequenceId: sequenceEnrollments.sequenceId,
        leadId: sequenceEnrollments.leadId,
        currentStep: sequenceEnrollments.currentStep,
        status: sequenceEnrollments.status,
        stopReason: sequenceEnrollments.stopReason,
        nextRunAt: sequenceEnrollments.nextRunAt,
        leadFirstName: leads.firstName,
        leadLastName: leads.lastName,
        leadCompany: leads.company,
      })
      .from(sequenceEnrollments)
      .innerJoin(leads, eq(sequenceEnrollments.leadId, leads.id))
      .where(eq(sequenceEnrollments.organizationId, ctx.organization.id));

    return apiSuccess({
      sequences: seqs.map((s) => ({
        ...s,
        steps: allSteps
          .filter((st) => st.sequenceId === s.id)
          .sort((a, b) => a.stepOrder - b.stepOrder),
        enrollments: enrollments.filter((e) => e.sequenceId === s.id),
      })),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = CreateSequenceSchema.parse(await req.json());

    const [seq] = await db
      .insert(followUpSequences)
      .values({
        organizationId: ctx.organization.id,
        name: body.name,
        description: body.description ?? null,
        isActive: true,
      })
      .returning();

    const steps = await db
      .insert(sequenceSteps)
      .values(
        body.steps.map((st, idx) => ({
          sequenceId: seq.id,
          stepOrder: idx + 1,
          delayDays: st.delayDays,
          subjectOverride: st.subjectOverride,
          bodyOverride: st.bodyOverride,
          conditionType: st.conditionType,
        }))
      )
      .returning();

    return apiSuccess({ sequence: { ...seq, steps } }, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = SequenceActionSchema.parse(await req.json());

    const [seq] = await db
      .select()
      .from(followUpSequences)
      .where(
        and(
          eq(followUpSequences.id, body.sequenceId),
          eq(followUpSequences.organizationId, ctx.organization.id)
        )
      )
      .limit(1);

    if (!seq) throw new AppError("Sequence not found", 404, "NOT_FOUND");

    if (body.action === "toggle") {
      const [updated] = await db
        .update(followUpSequences)
        .set({ isActive: body.isActive ?? !seq.isActive, updatedAt: new Date() })
        .where(eq(followUpSequences.id, seq.id))
        .returning();
      return apiSuccess({ sequence: updated });
    }

    if (body.action === "enroll" && body.leadId) {
      const [lead] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.id, body.leadId), eq(leads.organizationId, ctx.organization.id)))
        .limit(1);
      if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

      const nextRunAt = new Date();
      const [enrollment] = await db
        .insert(sequenceEnrollments)
        .values({
          organizationId: ctx.organization.id,
          sequenceId: seq.id,
          leadId: lead.id,
          currentStep: 1,
          status: "active",
          nextRunAt,
        })
        .onConflictDoNothing()
        .returning();

      if (enrollment) {
        await db
          .insert(scheduledJobs)
          .values({
            organizationId: ctx.organization.id,
            jobType: "sequence_step",
            payload: { enrollmentId: enrollment.id },
            runAt: nextRunAt,
            idempotencyKey: `enroll_${enrollment.id}_step_1`,
          })
          .onConflictDoNothing();
      }

      return apiSuccess({ enrollment }, 201);
    }

    throw new AppError("Invalid sequence action", 400, "BAD_REQUEST");
  } catch (err) {
    return apiError(err);
  }
}
