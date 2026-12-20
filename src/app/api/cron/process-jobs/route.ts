import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { getAuthContext } from "@/lib/auth";
import { processDueScheduledJobs } from "@/lib/services/scheduler";

async function handleCron(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = req.headers.get("authorization") || "";
    const ctx = await getAuthContext();

    let cronAuthorized = false;
    if (cronSecret && cronSecret.length >= 16) {
      const expected = Buffer.from(`Bearer ${cronSecret}`);
      const provided = Buffer.from(authHeader);
      cronAuthorized =
        expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
    }

    if (!ctx && !cronAuthorized) {
      throw new AppError("Unauthorized job execution request", 401, "UNAUTHORIZED");
    }

    const results = await processDueScheduledJobs(ctx?.organization.id);
    return apiSuccess({ processed: results.length, results });
  } catch (err) {
    return apiError(err);
  }
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
