import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { organizationMembers, users } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { createUserSession, verifyPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await checkRateLimit(`login:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many login attempts. Please wait a minute.", 429, "RATE_LIMITED");
    }

    const body = LoginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const [membership] = await db
      .select()
      .from(organizationMembers)
      .where(eq(organizationMembers.userId, user.id))
      .limit(1);

    await createUserSession(user.id, membership?.organizationId ?? null);

    return apiSuccess({
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (err) {
    return apiError(err);
  }
}
