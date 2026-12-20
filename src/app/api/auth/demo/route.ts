import { NextRequest } from "next/server";
import { ensureDemoWorkspace, seedDemoWorkspace } from "@/db/seed";
import { apiError, apiSuccess } from "@/lib/api-response";
import { createUserSession, getAuthContext } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const reset = Boolean(body?.reset);

    if (reset) {
      const ctx = await getAuthContext();
      if (ctx && !ctx.organization.isDemo) {
        // Never reset a non-demo org; just re-seed demo org
      }
      const { demoOrgId, demoUserId } = await seedDemoWorkspace();
      await createUserSession(demoUserId, demoOrgId);
      return apiSuccess({ demoOrgId, reset: true });
    }

    const { demoOrgId, demoUserId } = await ensureDemoWorkspace();
    await createUserSession(demoUserId, demoOrgId);
    return apiSuccess({ demoOrgId, reset: false });
  } catch (err) {
    return apiError(err);
  }
}
