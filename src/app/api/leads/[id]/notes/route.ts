import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activities, leadNotes, leads } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const NoteSchema = z.object({
  content: z.string().min(1).max(3000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("sales_rep");
    const { id } = await context.params;
    const body = NoteSchema.parse(await req.json());

    const [lead] = await db
      .select({ id: leads.id })
      .from(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, ctx.organization.id)))
      .limit(1);

    if (!lead) throw new AppError("Lead not found", 404, "NOT_FOUND");

    const [note] = await db
      .insert(leadNotes)
      .values({
        organizationId: ctx.organization.id,
        leadId: lead.id,
        authorId: ctx.user.id,
        content: body.content.trim(),
      })
      .returning();

    await db.insert(activities).values({
      organizationId: ctx.organization.id,
      leadId: lead.id,
      actorId: ctx.user.id,
      type: "note_added",
      title: "Added internal note",
      description: body.content.trim().slice(0, 140),
    });

    return apiSuccess({ note }, 201);
  } catch (err) {
    return apiError(err);
  }
}
