import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimitBuckets } from "@/db/schema";

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);
  const nowIso = now.toISOString();
  const nextResetIso = nextReset.toISOString();

  // Optional Upstash Redis REST backend when configured
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    try {
      const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `rl:${key}`],
          ["EXPIRE", `rl:${key}`, windowSec, "NX"],
        ]),
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const json = (await res.json()) as Array<{ result: number }>;
        const count = Number(json[0]?.result ?? 1);
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          resetAt: nextReset.getTime(),
        };
      }
    } catch {
      // Fall through to PostgreSQL-backed rate limiting
    }
  }

  // Shared PostgreSQL-backed atomic rate limit bucket
  const [row] = await db
    .insert(rateLimitBuckets)
    .values({
      key,
      count: 1,
      resetAt: nextReset,
    })
    .onConflictDoUpdate({
      target: rateLimitBuckets.key,
      set: {
        count: sql`CASE WHEN ${rateLimitBuckets.resetAt} <= ${nowIso}::timestamptz THEN 1 ELSE ${rateLimitBuckets.count} + 1 END`,
        resetAt: sql`CASE WHEN ${rateLimitBuckets.resetAt} <= ${nowIso}::timestamptz THEN ${nextResetIso}::timestamptz ELSE ${rateLimitBuckets.resetAt} END`,
      },
    })
    .returning();

  const count = row?.count ?? 1;
  const resetAtMs = row?.resetAt ? new Date(row.resetAt).getTime() : nextReset.getTime();
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt: resetAtMs,
  };
}
