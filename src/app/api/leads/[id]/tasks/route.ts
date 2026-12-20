import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { leads, tasks } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const CreateTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  dueAt: z.string().optional(),
});

const ToggleTaskSchema = z.object({
  taskId: z.string().uuid(),
  completed: z.boolean(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;
    const body = CreateTaskSchema.parse(await req.json());

    const [lead] = await db
      .select({ id: leads.id })
      .from(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, ctx.organization.id)))
      .limit(1);

    if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

    const [task] = await db
      .insert(tasks)
      .values({
        organizationId: ctx.organization.id,
        leadId: lead.id,
        assignedToId: ctx.user.id,
        title: body.title.trim(),
        description: body.description?.trim() ?? null,
        dueAt: body.dueAt ? new Date(body.dueAt) : new Date(Date.now() + 24 * 3600 * 1000),
      })
      .returning();

    return apiSuccess({ task }, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;
    const body = ToggleTaskSchema.parse(await req.json());

    const [updated] = await db
      .update(tasks)
      .set({
        completed: body.completed,
        completedAt: body.completed ? new Date() : null,
      })
      .where(
        and(
          eq(tasks.id, body.taskId),
          eq(tasks.leadId, id),
          eq(tasks.organizationId, ctx.organization.id)
        )
      )
      .returning();

    if (!updated) throw new AppError("Task not found", 404, "NOT_FOUND");
    return apiSuccess({ task: updated });
  } catch (err) {
    return apiError(err);
  }
}
