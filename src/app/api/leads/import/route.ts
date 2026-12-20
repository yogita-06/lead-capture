import { NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { leads } from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { ingestLead } from "@/lib/services/lead-intake";

const ImportRowSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  email: z.string().email(),
  phone: z.string().optional(),
  company: z.string().optional(),
  serviceInterested: z.string().optional(),
  budgetRange: z.string().optional(),
  timeline: z.string().optional(),
  message: z.string().optional(),
});

const CsvImportSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(200),
  skipDuplicates: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("sales_rep");
    const body = CsvImportSchema.parse(await req.json());

    let imported = 0;
    let duplicates = 0;
    let skippedDuplicates = 0;
    const invalidRows: Array<{ row: number; reason: string }> = [];

    for (let i = 0; i < body.rows.length; i++) {
      const parsed = ImportRowSchema.safeParse(body.rows[i]);
      if (!parsed.success) {
        invalidRows.push({
          row: i + 1,
          reason: parsed.error.issues.map((iss) => `${iss.path.join(".")}: ${iss.message}`).join("; "),
        });
        continue;
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const [existing] = await db
        .select({ id: leads.id })
        .from(leads)
        .where(
          and(
            eq(leads.organizationId, ctx.organization.id),
            sql`lower(${leads.email}) = ${normalizedEmail}`
          )
        )
        .limit(1);

      if (existing) {
        duplicates += 1;
        if (body.skipDuplicates) {
          skippedDuplicates += 1;
          continue;
        }
      }

      await ingestLead({
        organizationId: ctx.organization.id,
        actorId: ctx.user.id,
        ...parsed.data,
        consentGiven: false,
        sourceName: "CSV Import",
      });

      imported += 1;
    }

    return apiSuccess({
      imported,
      duplicates,
      skippedDuplicates,
      invalidRows,
    });
  } catch (err) {
    return apiError(err);
  }
}
