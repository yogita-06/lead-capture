import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { leads, workflowExecutionLogs, workflows } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { triggerWorkflowsForEvent } from "@/lib/services/automation";

const CreateWorkflowSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  triggerType: z.string().min(2),
  conditions: z
    .array(
      z.object({
        field: z.string(),
        operator: z.string(),
        value: z.union([z.string(), z.number()]),
      })
    )
    .default([]),
  actions: z
    .array(
      z.object({
        type: z.string(),
        config: z.record(z.string(), z.unknown()).default({}),
      })
    )
    .min(1),
});

const ToggleWorkflowSchema = z.object({
  workflowId: z.string().uuid(),
  isActive: z.boolean().optional(),
  testRun: z.boolean().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const list = await db
      .select()
      .from(workflows)
      .where(eq(workflows.organizationId, ctx.organization.id))
      .orderBy(desc(workflows.createdAt));

    const logs = await db
      .select()
      .from(workflowExecutionLogs)
      .where(eq(workflowExecutionLogs.organizationId, ctx.organization.id))
      .orderBy(desc(workflowExecutionLogs.executedAt))
      .limit(50);

    return apiSuccess({ workflows: list, logs });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("admin");
    const body = CreateWorkflowSchema.parse(await req.json());
    const [created] = await db
      .insert(workflows)
      .values({
        organizationId: ctx.organization.id,
        ...body,
        isActive: true,
      })
      .returning();
    return apiSuccess({ workflow: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("admin");
    const body = ToggleWorkflowSchema.parse(await req.json());

    const [wf] = await db
      .select()
      .from(workflows)
      .where(and(eq(workflows.id, body.workflowId), eq(workflows.organizationId, ctx.organization.id)))
      .limit(1);

    if (!wf) throw new AppError("Workflow not found", 404, "NOT_FOUND");

    if (body.testRun) {
      const [sampleLead] = await db
        .select()
        .from(leads)
        .where(eq(leads.organizationId, ctx.organization.id))
        .limit(1);
      if (!sampleLead) {
        throw new AppError("No leads in workspace to test workflow against", 400, "NO_LEADS");
      }
      const logs = await triggerWorkflowsForEvent({
        organizationId: ctx.organization.id,
        triggerType: wf.triggerType,
        lead: sampleLead,
        actorId: ctx.user.id,
      });
      return apiSuccess({ tested: true, logs });
    }

    const [updated] = await db
      .update(workflows)
      .set({ isActive: body.isActive ?? !wf.isActive, updatedAt: new Date() })
      .where(eq(workflows.id, wf.id))
      .returning();

    return apiSuccess({ workflow: updated });
  } catch (err) {
    return apiError(err);
  }
}
