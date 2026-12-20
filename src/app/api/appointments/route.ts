import { NextRequest } from "next/server";
import { and, asc, eq, gte, lte, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activities, appointments, leads, notifications } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const CreateAppointmentSchema = z.object({
  leadId: z.string().uuid().optional().nullable(),
  title: z.string().min(2).max(160),
  description: z.string().max(1000).optional(),
  startTime: z.string(),
  endTime: z.string(),
  timezone: z.string().default("America/New_York"),
  idempotencyKey: z.string().optional(),
});

const PatchAppointmentSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["scheduled", "completed", "cancelled"]).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const list = await db
      .select({
        id: appointments.id,
        leadId: appointments.leadId,
        title: appointments.title,
        description: appointments.description,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        timezone: appointments.timezone,
        status: appointments.status,
        meetingLink: appointments.meetingLink,
        createdAt: appointments.createdAt,
        leadFirstName: leads.firstName,
        leadLastName: leads.lastName,
        leadCompany: leads.company,
      })
      .from(appointments)
      .leftJoin(leads, eq(appointments.leadId, leads.id))
      .where(eq(appointments.organizationId, ctx.organization.id))
      .orderBy(asc(appointments.startTime));

    return apiSuccess({ appointments: list });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = CreateAppointmentSchema.parse(await req.json());

    const start = new Date(body.startTime);
    const end = new Date(body.endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      throw new AppError("Invalid start or end time", 400, "INVALID_TIME_RANGE");
    }

    if (body.leadId) {
      const [lead] = await db
        .select({ id: leads.id })
        .from(leads)
        .where(and(eq(leads.id, body.leadId), eq(leads.organizationId, ctx.organization.id)))
        .limit(1);
      if (!lead) {
        throw new AppError("Referenced lead not found in organization", 404, "NOT_FOUND");
      }
    }

    if (body.idempotencyKey) {
      const [existing] = await db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.organizationId, ctx.organization.id),
            eq(appointments.idempotencyKey, body.idempotencyKey)
          )
        )
        .limit(1);
      if (existing) return apiSuccess({ appointment: existing, idempotentHit: true });
    }

    // Availability conflict check
    const conflicts = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.organizationId, ctx.organization.id),
          ne(appointments.status, "cancelled"),
          lte(appointments.startTime, end),
          gte(appointments.endTime, start)
        )
      );

    if (conflicts.length > 0) {
      throw new AppError(
        "Time slot conflicts with an existing scheduled appointment",
        409,
        "TIME_SLOT_CONFLICT"
      );
    }

    const [created] = await db
      .insert(appointments)
      .values({
        organizationId: ctx.organization.id,
        leadId: body.leadId ?? null,
        hostUserId: ctx.user.id,
        title: body.title,
        description: body.description ?? null,
        startTime: start,
        endTime: end,
        timezone: body.timezone,
        status: "scheduled",
        meetingLink: ctx.organization.isDemo
          ? `https://meet.example.com/${crypto.randomUUID().slice(0, 8)}`
          : null,
        idempotencyKey: body.idempotencyKey ?? null,
      })
      .returning();

    if (body.leadId) {
      await db.insert(activities).values({
        organizationId: ctx.organization.id,
        leadId: body.leadId,
        actorId: ctx.user.id,
        type: "meeting_scheduled",
        title: `Scheduled meeting: ${body.title}`,
        description: `${start.toISOString()} (${body.timezone})`,
      });
    }

    await db.insert(notifications).values({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      type: "meeting_scheduled",
      title: "Appointment scheduled",
      message: body.title,
      href: "/app/appointments",
    });

    return apiSuccess({ appointment: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = PatchAppointmentSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.id, body.id),
          eq(appointments.organizationId, ctx.organization.id)
        )
      )
      .limit(1);

    if (!existing) throw new AppError("Appointment not found", 404, "NOT_FOUND");

    const nextStart = body.startTime ? new Date(body.startTime) : existing.startTime;
    const nextEnd = body.endTime ? new Date(body.endTime) : existing.endTime;

    if (
      Number.isNaN(nextStart.getTime()) ||
      Number.isNaN(nextEnd.getTime()) ||
      nextEnd <= nextStart
    ) {
      throw new AppError("Invalid start or end time", 400, "INVALID_TIME_RANGE");
    }

    if ((body.startTime || body.endTime) && body.status !== "cancelled") {
      const conflicts = await db
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          and(
            eq(appointments.organizationId, ctx.organization.id),
            ne(appointments.id, existing.id),
            ne(appointments.status, "cancelled"),
            lte(appointments.startTime, nextEnd),
            gte(appointments.endTime, nextStart)
          )
        );

      if (conflicts.length > 0) {
        throw new AppError(
          "Rescheduled time slot conflicts with an existing appointment",
          409,
          "TIME_SLOT_CONFLICT"
        );
      }
    }

    const [updated] = await db
      .update(appointments)
      .set({
        ...(body.status ? { status: body.status } : {}),
        ...(body.startTime ? { startTime: nextStart } : {}),
        ...(body.endTime ? { endTime: nextEnd } : {}),
      })
      .where(
        and(
          eq(appointments.id, body.id),
          eq(appointments.organizationId, ctx.organization.id)
        )
      )
      .returning();

    return apiSuccess({ appointment: updated });
  } catch (err) {
    return apiError(err);
  }
}
