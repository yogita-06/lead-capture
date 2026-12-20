import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, communications, emailDrafts, leads, organizations } from "@/db/schema";
import { AppError } from "@/lib/api-response";
import { logEvent } from "@/lib/logger";

export async function sendApprovedDraft(opts: {
  organizationId: string;
  draftId: string;
  actorId: string;
}): Promise<{
  draft: typeof emailDrafts.$inferSelect;
  mode: "simulated" | "resend";
}> {
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, opts.organizationId))
    .limit(1);

  if (!org) throw new AppError("Organization not found", 404, "NOT_FOUND");

  const [draft] = await db
    .select()
    .from(emailDrafts)
    .where(
      and(
        eq(emailDrafts.id, opts.draftId),
        eq(emailDrafts.organizationId, opts.organizationId)
      )
    )
    .limit(1);

  if (!draft) throw new AppError("Email draft not found", 404, "NOT_FOUND");
  if (draft.status === "sent") {
    throw new AppError("Duplicate send prevented: draft was already sent", 409, "ALREADY_SENT");
  }
  if (draft.status !== "approved" && draft.status !== "scheduled") {
    throw new AppError(
      "Draft must be approved by a team member before sending",
      400,
      "APPROVAL_REQUIRED"
    );
  }

  const [lead] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, draft.leadId), eq(leads.organizationId, opts.organizationId)))
    .limit(1);

  if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");
  if (lead.optedOut || lead.status === "opted_out") {
    throw new AppError("Cannot send: lead has opted out of communications", 400, "LEAD_OPTED_OUT");
  }
  if (!lead.consentGiven) {
    throw new AppError("Cannot send: communication consent not granted", 400, "CONSENT_REQUIRED");
  }

  const resendKey = process.env.RESEND_API_KEY;
  const useRealResend = !org.isDemo && Boolean(resendKey && resendKey.trim().length > 0);
  let externalMessageId: string | null = null;
  let deliveryMode: "simulated" | "resend" = "simulated";

  if (useRealResend && resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "LeadPilot AI <notifications@example.com>",
        to: [lead.email],
        subject: draft.subject,
        text: draft.body,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      await db
        .update(emailDrafts)
        .set({ status: "failed", failureReason: errText.slice(0, 500), updatedAt: new Date() })
        .where(eq(emailDrafts.id, draft.id));
      throw new AppError("External email provider failed to send", 502, "EMAIL_PROVIDER_ERROR");
    }

    const json = (await res.json()) as { id?: string };
    externalMessageId = json.id ?? null;
    deliveryMode = "resend";
  } else {
    externalMessageId = `sim_${crypto.randomUUID()}`;
    deliveryMode = "simulated";
    logEvent("info", "Simulated email send (demo mode or no RESEND_API_KEY)", {
      organizationId: opts.organizationId,
      draftId: draft.id,
      leadId: lead.id,
    });
  }

  const now = new Date();
  const [updated] = await db
    .update(emailDrafts)
    .set({
      status: "sent",
      sentAt: now,
      deliveryMode,
      externalMessageId,
      updatedAt: now,
    })
    .where(eq(emailDrafts.id, draft.id))
    .returning();

  await db.insert(communications).values({
    organizationId: opts.organizationId,
    leadId: lead.id,
    draftId: draft.id,
    direction: "outbound",
    channel: "email",
    subject: draft.subject,
    body: draft.body,
    deliveryStatus: deliveryMode,
  });

  await db
    .update(leads)
    .set({ lastContactedAt: now, updatedAt: now })
    .where(eq(leads.id, lead.id));

  await db.insert(activities).values({
    organizationId: opts.organizationId,
    leadId: lead.id,
    actorId: opts.actorId,
    type: "email_sent",
    title:
      deliveryMode === "simulated"
        ? `Follow-up simulated: "${draft.subject}"`
        : `Follow-up sent via Resend: "${draft.subject}"`,
    description:
      deliveryMode === "simulated"
        ? "Demo/sandbox mode: external email delivery was safely simulated."
        : `Delivered to ${lead.email}.`,
  });

  return { draft: updated, mode: deliveryMode };
}
