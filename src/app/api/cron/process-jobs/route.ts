import { NextRequest } from "next/server";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { getAuthContext } from "@/lib/auth";
import { processDueScheduledJobs } from "@/lib/services/scheduler";

export async function POST(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.get("authorization");
    const ctx = await getAuthContext();

    if (!ctx && (!cronSecret || authHeader !== `Bearer ${cronSecret}`)) {
      throw new AppError("Unauthorized job execution request", 401, "UNAUTHORIZED");
    }

    const results = await processDueScheduledJobs(ctx?.organization.id);
    return apiSuccess({ processed: results.length, results });
  } catch (err) {
    return apiError(err);
  }
}
