import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { emailTemplates } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

const TemplateSchema = z.object({
  name: z.string().min(2).max(120),
  category: z.string().min(2).max(60),
  subject: z.string().min(1).max(200),
  body: z.string().min(1).max(5000),
});

export async function GET() {
  try {
    const ctx = await requireAuth("viewer");
    const templates = await db
      .select()
      .from(emailTemplates)
      .where(eq(emailTemplates.organizationId, ctx.organization.id))
      .orderBy(desc(emailTemplates.createdAt));
    return apiSuccess({ templates });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = TemplateSchema.parse(await req.json());
    const [created] = await db
      .insert(emailTemplates)
      .values({
        organizationId: ctx.organization.id,
        ...body,
      })
      .returning();
    return apiSuccess({ template: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}
