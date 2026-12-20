import { and, eq, gte, lt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  appointments,
  communications,
  emailDrafts,
  emailTemplates,
  followUpSequences,
  leads,
  organizations,
  scheduledJobs,
  sequenceEnrollments,
  sequenceSteps,
} from "@/db/schema";
import { sendApprovedDraft } from "./delivery";

const ABANDONED_LOCK_MS = 5 * 60 * 1000;

export async function recoverAbandonedJobs(organizationId?: string) {
  const staleCutoff = new Date(Date.now() - ABANDONED_LOCK_MS);
  const staleJobs = await db
    .select()
    .from(scheduledJobs)
    .where(
      and(
        eq(scheduledJobs.status, "processing"),
        lt(scheduledJobs.lockedAt, staleCutoff),
        ...(organizationId ? [eq(scheduledJobs.organizationId, organizationId)] : [])
      )
    );

  for (const job of staleJobs) {
    const nextStatus = job.attempts >= job.maxAttempts ? "failed" : "pending";
    const backoffMs = Math.pow(2, Math.max(1, job.attempts)) * 60_000;
    await db
      .update(scheduledJobs)
      .set({
        status: nextStatus,
        lockedAt: null,
        runAt: new Date(Date.now() + backoffMs),
        lastError: "Recovered abandoned processing lock after timeout",
      })
      .where(and(eq(scheduledJobs.id, job.id), eq(scheduledJobs.status, "processing")));
  }

  return staleJobs.length;
}

export async function processDueScheduledJobs(organizationId?: string) {
  await recoverAbandonedJobs(organizationId);

  const now = new Date();
  const dueJobs = await db
    .select()
    .from(scheduledJobs)
    .where(
      and(
        eq(scheduledJobs.status, "pending"),
        lte(scheduledJobs.runAt, now),
        ...(organizationId ? [eq(scheduledJobs.organizationId, organizationId)] : [])
      )
    )
    .limit(25);

  const results: Array<{ id: string; status: string; detail?: string }> = [];

  for (const job of dueJobs) {
    const claimed = await db
      .update(scheduledJobs)
      .set({
        status: "processing",
        lockedAt: new Date(),
        attempts: sql`${scheduledJobs.attempts} + 1`,
      })
      .where(and(eq(scheduledJobs.id, job.id), eq(scheduledJobs.status, "pending")))
      .returning();

    if (claimed.length === 0) continue;

    try {
      if (job.jobType === "scheduled_email") {
        const draftId = String(job.payload.draftId || "");
        const actorId = String(job.payload.actorId || "");
        if (draftId) {
          await sendApprovedDraft({
            organizationId: job.organizationId,
            draftId,
            actorId: actorId || "system",
          });
        }
      } else if (job.jobType === "sequence_step") {
        const enrollmentId = String(job.payload.enrollmentId || "");
        await executeSequenceStep(job.organizationId, enrollmentId);
      }

      await db
        .update(scheduledJobs)
        .set({ status: "completed", lockedAt: null })
        .where(eq(scheduledJobs.id, job.id));

      results.push({ id: job.id, status: "completed" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const nextAttempt = job.attempts + 1;
      const nextStatus = nextAttempt >= job.maxAttempts ? "failed" : "pending";
      const backoffMs = Math.pow(2, nextAttempt) * 60_000;
      await db
        .update(scheduledJobs)
        .set({
          status: nextStatus,
          lockedAt: null,
          runAt: nextStatus === "pending" ? new Date(Date.now() + backoffMs) : job.runAt,
          lastError: msg.slice(0, 400),
        })
        .where(eq(scheduledJobs.id, job.id));
      results.push({ id: job.id, status: nextStatus, detail: msg });
    }
  }

  return results;
}

export async function executeSequenceStep(organizationId: string, enrollmentId: string) {
  const [enrollment] = await db
    .select()
    .from(sequenceEnrollments)
    .where(
      and(
        eq(sequenceEnrollments.id, enrollmentId),
        eq(sequenceEnrollments.organizationId, organizationId)
      )
    )
    .limit(1);

  if (!enrollment || enrollment.status !== "active") {
    return { skipped: true, reason: "Enrollment not active" };
  }

  const [sequence] = await db
    .select()
    .from(followUpSequences)
    .where(eq(followUpSequences.id, enrollment.sequenceId))
    .limit(1);

  if (!sequence || !sequence.isActive) {
    return { skipped: true, reason: "Sequence paused" };
  }

  const [lead] = await db
    .select()
    .from(leads)
    .where(eq(leads.id, enrollment.leadId))
    .limit(1);

  if (!lead) {
    await db
      .update(sequenceEnrollments)
      .set({ status: "stopped", stopReason: "Lead not found", updatedAt: new Date() })
      .where(eq(sequenceEnrollments.id, enrollment.id));
    return { skipped: true, reason: "Lead not found" };
  }

  // Evaluate stop conditions including inbound replies
  let stopReason: string | null = null;
  if (lead.optedOut || lead.status === "opted_out") {
    stopReason = "lead_opted_out";
  } else if (lead.status === "won") {
    stopReason = "marked_won";
  } else if (lead.status === "lost") {
    stopReason = "marked_lost";
  } else {
    const [inboundReply] = await db
      .select({ id: communications.id })
      .from(communications)
      .where(
        and(
          eq(communications.leadId, lead.id),
          eq(communications.organizationId, organizationId),
          eq(communications.direction, "inbound"),
          gte(communications.createdAt, enrollment.createdAt)
        )
      )
      .limit(1);
    if (inboundReply) {
      stopReason = "lead_replied";
    } else {
      const [meeting] = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          and(
            eq(appointments.leadId, lead.id),
            eq(appointments.status, "scheduled")
          )
        )
        .limit(1);
      if (meeting) stopReason = "meeting_booked";
    }
  }

  if (stopReason) {
    await db
      .update(sequenceEnrollments)
      .set({ status: "stopped", stopReason, nextRunAt: null, updatedAt: new Date() })
      .where(eq(sequenceEnrollments.id, enrollment.id));
    return { stopped: true, stopReason };
  }

  const steps = await db
    .select()
    .from(sequenceSteps)
    .where(eq(sequenceSteps.sequenceId, sequence.id));

  const sortedSteps = steps.sort((a, b) => a.stepOrder - b.stepOrder);
  const currentStep = sortedSteps.find((s) => s.stepOrder === enrollment.currentStep);

  if (!currentStep) {
    await db
      .update(sequenceEnrollments)
      .set({ status: "completed", nextRunAt: null, updatedAt: new Date() })
      .where(eq(sequenceEnrollments.id, enrollment.id));
    return { completed: true };
  }

  let subject = currentStep.subjectOverride || `Follow-up for ${lead.company ?? lead.firstName}`;
  let body =
    currentStep.bodyOverride ||
    `Hi ${lead.firstName},\n\nFollowing up regarding ${lead.serviceInterested ?? "your inquiry"}. Let me know if you'd like to schedule a quick call.\n\nBest regards,\nSales Team`;

  if (currentStep.templateId) {
    const [tpl] = await db
      .select()
      .from(emailTemplates)
      .where(
        and(
          eq(emailTemplates.id, currentStep.templateId),
          eq(emailTemplates.organizationId, organizationId)
        )
      )
      .limit(1);
    if (tpl) {
      const [org] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.id, organizationId))
        .limit(1);
      const vars: Record<string, string> = {
        "{{first_name}}": lead.firstName,
        "{{company}}": lead.company || "your team",
        "{{service}}": lead.serviceInterested || "our services",
        "{{meeting_date}}": "this Thursday",
        "{{sender_name}}": org?.name || "Sales Team",
      };
      subject = tpl.subject;
      body = tpl.body;
      for (const [k, v] of Object.entries(vars)) {
        subject = subject.replaceAll(k, v);
        body = body.replaceAll(k, v);
      }
    }
  }

  const idempotencyKey = `seq_${enrollment.id}_step_${currentStep.stepOrder}`;
  await db
    .insert(emailDrafts)
    .values({
      organizationId,
      leadId: lead.id,
      templateId: currentStep.templateId,
      subject,
      body,
      status: "draft",
      deliveryMode: "simulated",
      idempotencyKey,
    })
    .onConflictDoNothing();

  const nextStep = sortedSteps.find((s) => s.stepOrder > currentStep.stepOrder);
  if (nextStep) {
    const nextRunAt = new Date(Date.now() + nextStep.delayDays * 24 * 3600 * 1000);
    await db
      .update(sequenceEnrollments)
      .set({
        currentStep: nextStep.stepOrder,
        nextRunAt,
        updatedAt: new Date(),
      })
      .where(eq(sequenceEnrollments.id, enrollment.id));

    // Enqueue durable scheduled job for the next step
    await db
      .insert(scheduledJobs)
      .values({
        organizationId,
        jobType: "sequence_step",
        payload: { enrollmentId: enrollment.id },
        runAt: nextRunAt,
        idempotencyKey: `enroll_${enrollment.id}_step_${nextStep.stepOrder}`,
      })
      .onConflictDoNothing();
  } else {
    await db
      .update(sequenceEnrollments)
      .set({ status: "completed", nextRunAt: null, updatedAt: new Date() })
      .where(eq(sequenceEnrollments.id, enrollment.id));
  }

  return { draftCreated: true, stepOrder: currentStep.stepOrder, nextStep: nextStep?.stepOrder ?? null };
}
