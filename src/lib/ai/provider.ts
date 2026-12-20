import { GoogleGenAI } from "@google/genai";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiUsageRecords, organizations } from "@/db/schema";
import { logEvent } from "@/lib/logger";

export interface AiGenerationOptions {
  organizationId: string;
  userId?: string | null;
  operation: "qualify_lead" | "generate_followup" | "sales_assistant";
  model?: string;
  dailyCap?: number;
  systemInstruction: string;
  prompt: string;
  responseSchema?: Record<string, unknown>;
}

export interface AiGenerationResult {
  text: string;
  provider: "gemini" | "deterministic_fallback";
  model: string;
}

export async function checkAndRecordAiUsage(
  organizationId: string,
  dailyCap = Number(process.env.AI_DAILY_ORG_REQUEST_CAP ?? 500)
): Promise<boolean> {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(aiUsageRecords)
    .where(
      and(
        eq(aiUsageRecords.organizationId, organizationId),
        gte(aiUsageRecords.createdAt, startOfDay)
      )
    );

  return (row?.count ?? 0) < dailyCap;
}

export async function generateWithAiProvider(
  opts: AiGenerationOptions
): Promise<AiGenerationResult | null> {
  const [org] = await db
    .select({ isDemo: organizations.isDemo })
    .from(organizations)
    .where(eq(organizations.id, opts.organizationId))
    .limit(1);

  if (org?.isDemo && process.env.ALLOW_DEMO_LIVE_AI !== "true") {
    return null;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    return null;
  }

  const allowed = await checkAndRecordAiUsage(opts.organizationId, opts.dailyCap);
  if (!allowed) {
    logEvent("warn", "Organization daily AI usage cap reached", {
      organizationId: opts.organizationId,
      operation: opts.operation,
    });
    return null;
  }

  const model = opts.model || process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const ai = new GoogleGenAI({ apiKey });

  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: opts.prompt,
        config: {
          systemInstruction: opts.systemInstruction,
          temperature: 0.2,
          ...(opts.responseSchema
            ? {
                responseMimeType: "application/json",
                responseJsonSchema: opts.responseSchema,
              }
            : {}),
        },
      });

      const text = response.text ?? "";
      await db.insert(aiUsageRecords).values({
        organizationId: opts.organizationId,
        userId: opts.userId ?? null,
        operation: opts.operation,
        provider: "gemini",
        model,
        tokensEstimated: Math.ceil((opts.prompt.length + text.length) / 4),
        success: true,
      });

      return { text, provider: "gemini", model };
    } catch (err) {
      lastError = err;
      logEvent("warn", "Gemini API attempt failed", {
        attempt,
        operation: opts.operation,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await db.insert(aiUsageRecords).values({
    organizationId: opts.organizationId,
    userId: opts.userId ?? null,
    operation: opts.operation,
    provider: "gemini",
    model,
    tokensEstimated: 0,
    success: false,
  });

  logEvent("error", "Gemini API failed after retries; falling back", {
    operation: opts.operation,
    error: lastError instanceof Error ? lastError.message : String(lastError),
  });
  return null;
}
