import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { ensureDemoWorkspace } from "@/db/seed";
import { formConfigurations } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/rate-limit";
import { ingestLead } from "@/lib/services/lead-intake";

const PublicFormSubmitSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).optional(),
  email: z.string().email().max(160),
  phone: z.string().max(40).optional(),
  company: z.string().max(140).optional(),
  website: z.string().max(200).optional(),
  serviceInterested: z.string().max(140).optional(),
  budgetRange: z.string().max(100).optional(),
  timeline: z.string().max(100).optional(),
  message: z.string().max(3000).optional(),
  consentGiven: z.boolean().default(false),
  honeypot: z.string().max(200).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    await ensureDbReady();
    const { slug } = await context.params;
    if (slug === "apex-digital-demo") {
      await ensureDemoWorkspace();
    }

    const [form] = await db
      .select()
      .from(formConfigurations)
      .where(eq(formConfigurations.slug, slug))
      .limit(1);

    if (!form || !form.isActive) {
      throw new AppError("Lead capture form not found", 404, "NOT_FOUND");
    }

    return apiSuccess({ form });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    await ensureDbReady();
    const { slug } = await context.params;
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await checkRateLimit(`public_form:${slug}:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many submissions. Please try again shortly.", 429, "RATE_LIMITED");
    }

    if (slug === "apex-digital-demo") {
      await ensureDemoWorkspace();
    }

    const [form] = await db
      .select()
      .from(formConfigurations)
      .where(eq(formConfigurations.slug, slug))
      .limit(1);

    if (!form || !form.isActive) {
      throw new AppError("Lead capture form not found", 404, "NOT_FOUND");
    }

    const body = PublicFormSubmitSchema.parse(await req.json());

    if (form.requireConsent && !body.consentGiven) {
      throw new AppError("Communication consent is required to submit this form", 422, "CONSENT_REQUIRED");
    }

    // Honeypot spam protection
    if (body.honeypot && body.honeypot.trim().length > 0) {
      return apiSuccess({ accepted: true, message: form.successMessage }, 202);
    }

    const result = await ingestLead({
      organizationId: form.organizationId,
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      phone: body.phone,
      company: body.company,
      website: body.website,
      serviceInterested: body.serviceInterested,
      budgetRange: body.budgetRange,
      timeline: body.timeline,
      message: body.message,
      sourceName: "Website Form",
      consentGiven: body.consentGiven,
    });

    return apiSuccess(
      {
        leadId: result.lead.id,
        score: result.lead.qualificationScore,
        classification: result.lead.classification,
        message: form.successMessage,
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
