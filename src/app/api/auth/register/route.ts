import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { createDefaultOrgResources } from "@/db/seed";
import { organizationMembers, organizations, userPreferences, users } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { createUserSession, hashPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { slugify } from "@/lib/utils";

const RegisterSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().max(150),
  password: z.string().min(8).max(100),
  organizationName: z.string().min(2).max(120),
  inviteCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many registration attempts. Please try again later.", 429, "RATE_LIMITED");
    }

    const body = RegisterSchema.parse(await req.json());

    // Controlled registration gate for production/portfolio deployments
    const allowPublic = process.env.ALLOW_PUBLIC_REGISTRATION === "true";
    const requiredInvite = process.env.REGISTRATION_INVITE_CODE?.trim();

    if (!allowPublic) {
      if (requiredInvite && requiredInvite.length > 0) {
        const provided = Buffer.from(body.inviteCode?.trim() || "");
        const expected = Buffer.from(requiredInvite);
        if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
          throw new AppError(
            "Valid registration invite code is required",
            403,
            "INVALID_INVITE_CODE"
          );
        }
      } else if (process.env.NODE_ENV === "production") {
        throw new AppError(
          "Public registration is disabled for this deployment. Use the interactive demo or contact the administrator.",
          403,
          "REGISTRATION_DISABLED"
        );
      }
    }

    const email = body.email.trim().toLowerCase();

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      throw new AppError("An account with this email already exists", 409, "EMAIL_EXISTS");
    }

    const passwordHash = await hashPassword(body.password);
    const [user] = await db
      .insert(users)
      .values({
        name: body.name.trim(),
        email,
        passwordHash,
        emailVerified: false,
      })
      .returning();

    await db.insert(userPreferences).values({
      userId: user.id,
      theme: "system",
    });

    const baseSlug = slugify(body.organizationName) || "workspace";
    const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`;

    const [org] = await db
      .insert(organizations)
      .values({
        name: body.organizationName.trim(),
        slug,
        isDemo: false,
        onboardingCompleted: false,
        onboardingStep: 1,
      })
      .returning();

    await db.insert(organizationMembers).values({
      organizationId: org.id,
      userId: user.id,
      role: "owner",
    });

    await createDefaultOrgResources(org.id);
    await createUserSession(user.id, org.id);

    return apiSuccess(
      {
        user: { id: user.id, name: user.name, email: user.email },
        organization: { id: org.id, name: org.name, slug: org.slug },
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
