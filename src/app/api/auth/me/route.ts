import { ensureDbReady } from "@/db/bootstrap";
import { apiError, apiSuccess } from "@/lib/api-response";
import { getAuthContext } from "@/lib/auth";

export async function GET() {
  try {
    await ensureDbReady();
    const ctx = await getAuthContext();
    if (!ctx) {
      return apiSuccess({ authenticated: false, user: null, organization: null, role: null });
    }
    return apiSuccess({
      authenticated: true,
      user: ctx.user,
      organization: ctx.organization,
      role: ctx.role,
    });
  } catch (err) {
    return apiError(err);
  }
}
