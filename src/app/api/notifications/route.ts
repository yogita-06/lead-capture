import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const MarkReadSchema = z.object({
  id: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.organizationId, ctx.organization.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);

    return apiSuccess({
      notifications: list,
      unreadCount: list.filter((n) => !n.isRead).length,
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const body = MarkReadSchema.parse(await req.json());

    if (body.markAll) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.organizationId, ctx.organization.id));
    } else if (body.id) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.id, body.id),
            eq(notifications.organizationId, ctx.organization.id)
          )
        );
    }

    return apiSuccess({ updated: true });
  } catch (err) {
    return apiError(err);
  }
}
