import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, invitations, organizationMembers, ROLE_VALUES, users } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const InviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(ROLE_VALUES),
});

const RoleUpdateSchema = z.object({
  memberId: z.string().uuid(),
  role: z.enum(ROLE_VALUES),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const members = await db
      .select({
        id: organizationMembers.id,
        userId: organizationMembers.userId,
        role: organizationMembers.role,
        createdAt: organizationMembers.createdAt,
        name: users.name,
        email: users.email,
      })
      .from(organizationMembers)
      .innerJoin(users, eq(organizationMembers.userId, users.id))
      .where(eq(organizationMembers.organizationId, ctx.organization.id));

    const pendingInvites = await db
      .select()
      .from(invitations)
      .where(eq(invitations.organizationId, ctx.organization.id));

    return apiSuccess({ members, invitations: pendingInvites });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("admin");
    const body = InviteSchema.parse(await req.json());
    const token = crypto.randomUUID();

    const [invite] = await db
      .insert(invitations)
      .values({
        organizationId: ctx.organization.id,
        email: body.email.trim().toLowerCase(),
        role: body.role,
        token,
        invitedById: ctx.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      })
      .returning();

    await db.insert(auditLogs).values({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "team.invited",
      entityType: "invitation",
      entityId: invite.id,
      metadata: { email: invite.email, role: invite.role },
    });

    return apiSuccess({ invitation: invite }, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("owner");
    const body = RoleUpdateSchema.parse(await req.json());

    const [updated] = await db
      .update(organizationMembers)
      .set({ role: body.role })
      .where(
        and(
          eq(organizationMembers.id, body.memberId),
          eq(organizationMembers.organizationId, ctx.organization.id)
        )
      )
      .returning();

    if (!updated) throw new AppError("Member not found", 404, "NOT_FOUND");
    return apiSuccess({ member: updated });
  } catch (err) {
    return apiError(err);
  }
}
