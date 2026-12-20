import { NextRequest } from "next/server";
import { seedDemoWorkspace } from "@/db/seed";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { createUserSession, getAuthContext } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { ensureDbReady } from "@/db/bootstrap";

export async function POST(req: NextRequest) {
  try {
    await ensureDbReady();
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = await checkRateLimit(`demo:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many demo requests. Please wait a minute.", 429, "RATE_LIMITED");
    }

    const body = await req.json().catch(() => ({}));
    const reset = Boolean(body?.reset);

    const ctx = await getAuthContext();

    if (reset) {
      if (!ctx || !ctx.organization.isDemo) {
        throw new AppError(
          "Reset is only permitted for your own active demo session",
          403,
          "FORBIDDEN_DEMO_RESET"
        );
      }
      const { demoOrgId, demoUserId } = await seedDemoWorkspace({
        slug: ctx.organization.slug,
        userId: ctx.user.id,
      });
      await createUserSession(demoUserId, demoOrgId);
      return apiSuccess({ demoOrgId, reset: true });
    }

    // If caller already has an active demo session, reuse it rather than spawning duplicates
    if (ctx && ctx.organization.isDemo) {
      return apiSuccess({ demoOrgId: ctx.organization.id, reset: false });
    }

    // Each new demo visitor gets an isolated demo organization
    const isolatedSlug = `demo-${crypto.randomUUID().slice(0, 12)}`;
    const { demoOrgId, demoUserId } = await seedDemoWorkspace({ slug: isolatedSlug });
    await createUserSession(demoUserId, demoOrgId);
    return apiSuccess({ demoOrgId, reset: false });
  } catch (err) {
    return apiError(err);
  }
}
