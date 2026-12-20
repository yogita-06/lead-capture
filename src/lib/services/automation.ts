import { and, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "@/db";
import {
  emailDrafts,
  notifications,
  organizations,
  tasks,
  workflowExecutionLogs,
  workflows,
  type leads,
} from "@/db/schema";
import { generateFollowUpDraft } from "@/lib/ai/followup";
import { logEvent } from "@/lib/logger";

type LeadRow = typeof leads.$inferSelect;

function evaluateConditions(
  conditions: Array<{ field: string; operator: string; value: string | number }>,
  lead: LeadRow
): boolean {
  for (const cond of conditions) {
    const raw = (lead as Record<string, unknown>)[cond.field];
    const actualNum = typeof raw === "number" ? raw : Number(raw);
    const targetNum = Number(cond.value);
    const actualStr = String(raw ?? "").toLowerCase();
    const targetStr = String(cond.value ?? "").toLowerCase();

    switch (cond.operator) {
      case "gte":
        if (Number.isNaN(actualNum) || actualNum < targetNum) return false;
        break;
      case "lte":
        if (Number.isNaN(actualNum) || actualNum > targetNum) return false;
        break;
      case "eq":
        if (actualStr !== targetStr) return false;
        break;
      case "contains":
        if (!actualStr.includes(targetStr)) return false;
        break;
      default:
        break;
    }
  }
  return true;
}

export async function triggerWorkflowsForEvent(opts: {
  organizationId: string;
  triggerType: string;
  lead: LeadRow;
  actorId?: string | null;
}) {
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, opts.organizationId))
    .limit(1);

  if (!org) return [];

  const activeWorkflows = await db
    .select()
    .from(workflows)
    .where(
      and(
        eq(workflows.organizationId, opts.organizationId),
        eq(workflows.triggerType, opts.triggerType),
        eq(workflows.isActive, true)
      )
    );

  const logs = [];

  for (const wf of activeWorkflows) {
    const matched = evaluateConditions(wf.conditions, opts.lead);
    if (!matched) {
      const [skippedLog] = await db
        .insert(workflowExecutionLogs)
        .values({
          organizationId: opts.organizationId,
          workflowId: wf.id,
          leadId: opts.lead.id,
          status: "skipped",
          details: { reason: "Conditions not met" },
        })
        .returning();
      logs.push(skippedLog);
      continue;
    }

    try {
      const actionResults: string[] = [];

      for (const action of wf.actions) {
        if (action.type === "create_task") {
          await db.insert(tasks).values({
            organizationId: opts.organizationId,
            leadId: opts.lead.id,
            assignedToId: opts.lead.assignedToId ?? opts.actorId ?? null,
            title: String(action.config.title || `Follow up with ${opts.lead.firstName}`),
            description: `Created automatically by workflow "${wf.name}"`,
            dueAt: new Date(Date.now() + 24 * 3600 * 1000),
          });
          actionResults.push("create_task");
        } else if (action.type === "create_notification") {
          await db.insert(notifications).values({
            organizationId: opts.organizationId,
            userId: opts.lead.assignedToId ?? opts.actorId ?? null,
            type: "workflow_triggered",
            title: String(action.config.title || wf.name),
            message: `${opts.lead.firstName} ${opts.lead.lastName} (${opts.lead.company ?? "No company"}) matched "${wf.name}".`,
            href: `/app/leads/${opts.lead.id}`,
          });
          actionResults.push("create_notification");
        } else if (action.type === "generate_follow_up_draft") {
          const generated = await generateFollowUpDraft({
            organizationId: opts.organizationId,
            userId: opts.actorId,
            organizationName: org.name,
            senderName: "Sales Team",
            lead: {
              firstName: opts.lead.firstName,
              lastName: opts.lead.lastName,
              company: opts.lead.company,
              serviceInterested: opts.lead.serviceInterested,
              budgetRange: opts.lead.budgetRange,
              timeline: opts.lead.timeline,
              message: opts.lead.message,
            },
            draftType: "initial_response",
            tone: "consultative",
            length: "medium",
          });

          await db.insert(emailDrafts).values({
            organizationId: opts.organizationId,
            leadId: opts.lead.id,
            createdById: opts.actorId ?? null,
            subject: generated.subject,
            body: generated.body,
            tone: "consultative",
            status: "draft",
            deliveryMode: "simulated",
          });
          actionResults.push("generate_follow_up_draft");
        } else if (action.type === "trigger_n8n_webhook") {
          const webhookUrl = process.env.N8N_WEBHOOK_URL;
          if (!org.isDemo && webhookUrl) {
            const payload = JSON.stringify({
              event: opts.triggerType,
              organizationId: opts.organizationId,
              lead: {
                id: opts.lead.id,
                name: `${opts.lead.firstName} ${opts.lead.lastName}`.trim(),
                email: opts.lead.email,
                company: opts.lead.company,
                service: opts.lead.serviceInterested,
                budget: opts.lead.budgetRange,
                timeline: opts.lead.timeline,
                score: opts.lead.qualificationScore,
                classification: opts.lead.classification,
              },
            });
            const secret = process.env.N8N_WEBHOOK_SECRET || "";
            const signature = secret
              ? crypto.createHmac("sha256", secret).update(payload).digest("hex")
              : "";
            const res = await fetch(webhookUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(signature ? { "x-leadpilot-signature": signature } : {}),
              },
              body: payload,
              signal: AbortSignal.timeout(8000),
            });
            if (!res.ok) {
              const errText = await res.text().catch(() => "");
              throw new Error(`n8n webhook returned HTTP ${res.status}: ${errText.slice(0, 200)}`);
            }
            actionResults.push(`trigger_n8n_webhook:sent:${res.status}`);
          } else {
            actionResults.push("trigger_n8n_webhook:simulated");
          }
        }
      }

      const [log] = await db
        .insert(workflowExecutionLogs)
        .values({
          organizationId: opts.organizationId,
          workflowId: wf.id,
          leadId: opts.lead.id,
          status: org.isDemo ? "simulated" : "success",
          details: { actions: actionResults },
        })
        .returning();
      logs.push(log);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logEvent("error", "Workflow execution failed", { workflowId: wf.id, error: msg });
      const [errLog] = await db
        .insert(workflowExecutionLogs)
        .values({
          organizationId: opts.organizationId,
          workflowId: wf.id,
          leadId: opts.lead.id,
          status: "failed",
          errorMessage: msg.slice(0, 400),
          details: {},
        })
        .returning();
      logs.push(errLog);
    }
  }

  return logs;
}
