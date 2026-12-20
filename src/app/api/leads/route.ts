import { NextRequest } from "next/server";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, leads, pipelineStages, users } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth, assertUserInOrganization } from "@/lib/auth";
import { ingestLead } from "@/lib/services/lead-intake";

const CreateLeadSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).optional(),
  email: z.string().email().max(160),
  phone: z.string().max(40).optional().nullable(),
  company: z.string().max(140).optional().nullable(),
  website: z.string().max(200).optional().nullable(),
  jobTitle: z.string().max(100).optional().nullable(),
  serviceInterested: z.string().max(140).optional().nullable(),
  budgetRange: z.string().max(100).optional().nullable(),
  estimatedValue: z.number().int().min(0).max(10_000_000).optional(),
  timeline: z.string().max(100).optional().nullable(),
  message: z.string().max(3000).optional().nullable(),
  sourceName: z.string().max(80).optional(),
  consentGiven: z.boolean().optional(),
  assignedToId: z.string().uuid().optional().nullable(),
});

const BulkUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(["assign", "status", "archive"]),
  assignedToId: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "archived", "won", "lost"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(100, Math.max(5, Number(sp.get("pageSize") || 20)));
    const search = sp.get("search")?.trim() || "";
    const classification = sp.get("classification") || "";
    const status = sp.get("status") || "";
    const source = sp.get("source") || "";
    const sortField = sp.get("sortBy") || "createdAt";
    const sortDir = sp.get("sortDir") === "asc" ? "asc" : "desc";

    const conditions = [eq(leads.organizationId, ctx.organization.id)];
    if (search) {
      const pattern = `%${search}%`;
      const searchCond = or(
        ilike(leads.firstName, pattern),
        ilike(leads.lastName, pattern),
        ilike(leads.email, pattern),
        ilike(leads.company, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }
    if (classification && classification !== "all") {
      conditions.push(eq(leads.classification, classification as typeof leads.classification._.data));
    }
    if (status && status !== "all") {
      conditions.push(eq(leads.status, status));
    } else {
      conditions.push(sql`${leads.status} != 'archived'`);
    }
    if (source && source !== "all") {
      conditions.push(eq(leads.sourceName, source));
    }

    const whereClause = and(...conditions);

    const [{ total }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(leads)
      .where(whereClause);

    const orderCol =
      sortField === "qualificationScore"
        ? leads.qualificationScore
        : sortField === "estimatedValue"
        ? leads.estimatedValue
        : sortField === "firstName"
        ? leads.firstName
        : leads.createdAt;

    const rows = await db
      .select({
        id: leads.id,
        firstName: leads.firstName,
        lastName: leads.lastName,
        email: leads.email,
        phone: leads.phone,
        company: leads.company,
        serviceInterested: leads.serviceInterested,
        budgetRange: leads.budgetRange,
        estimatedValue: leads.estimatedValue,
        sourceName: leads.sourceName,
        qualificationScore: leads.qualificationScore,
        classification: leads.classification,
        priority: leads.priority,
        status: leads.status,
        stageId: leads.stageId,
        assignedToId: leads.assignedToId,
        lastContactedAt: leads.lastContactedAt,
        nextFollowUpAt: leads.nextFollowUpAt,
        createdAt: leads.createdAt,
        stageName: pipelineStages.name,
        stageColor: pipelineStages.color,
        assignedName: users.name,
      })
      .from(leads)
      .leftJoin(pipelineStages, eq(leads.stageId, pipelineStages.id))
      .leftJoin(users, eq(leads.assignedToId, users.id))
      .where(whereClause)
      .orderBy(sortDir === "asc" ? asc(orderCol) : desc(orderCol))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    return apiSuccess({
      items: rows,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = CreateLeadSchema.parse(await req.json());

    if (body.assignedToId) {
      await assertUserInOrganization(ctx.organization.id, body.assignedToId);
    }

    const result = await ingestLead({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      ...body,
      sourceName: body.sourceName || "Manual Entry",
    });

    return apiSuccess(result, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = BulkUpdateSchema.parse(await req.json());

    const updatePayload: Partial<typeof leads.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (body.action === "assign") {
      if (body.assignedToId) {
        await assertUserInOrganization(ctx.organization.id, body.assignedToId);
      }
      updatePayload.assignedToId = body.assignedToId ?? null;
    } else if (body.action === "status" && body.status) {
      updatePayload.status = body.status;
    } else if (body.action === "archive") {
      updatePayload.status = "archived";
    }

    const updated = await db
      .update(leads)
      .set(updatePayload)
      .where(
        and(
          eq(leads.organizationId, ctx.organization.id),
          inArray(leads.id, body.ids)
        )
      )
      .returning({ id: leads.id });

    await db.insert(auditLogs).values({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: `leads.bulk_${body.action}`,
      entityType: "lead",
      metadata: { count: updated.length, ids: body.ids },
    });

    return apiSuccess({ updatedCount: updated.length });
  } catch (err) {
    return apiError(err);
  }
}
