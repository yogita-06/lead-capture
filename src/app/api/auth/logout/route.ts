import { apiError, apiSuccess } from "@/lib/api-response";
import { clearUserSession } from "@/lib/auth";

export async function POST() {
  try {
    await clearUserSession();
    return apiSuccess({ loggedOut: true });
  } catch (err) {
    return apiError(err);
  }
}
