import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { leads, pipelineStages } from "@/db/schema";
import { generateWithAiProvider } from "./provider";
import { formatCurrency } from "@/lib/utils";

export interface AssistantReference {
  type: "lead" | "pipeline";
  id: string;
  label: string;
}

export async function runSalesAssistantQuery(opts: {
  organizationId: string;
  userId: string;
  question: string;
  aiModel?: string;
}): Promise<{
  answer: string;
  references: AssistantReference[];
  providerUsed: string;
}> {
  const orgLeads = await db
    .select()
    .from(leads)
    .where(and(eq(leads.organizationId, opts.organizationId), ne(leads.status, "archived")))
    .orderBy(desc(leads.qualificationScore))
    .limit(200);

  const stages = await db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.organizationId, opts.organizationId));

  const stageMap = new Map(stages.map((s) => [s.id, s]));
  const now = new Date();

  const dueFollowUps = orgLeads.filter(
    (l) =>
      l.status === "active" &&
      l.nextFollowUpAt &&
      new Date(l.nextFollowUpAt) <= now
  );

  const topScored = orgLeads
    .filter((l) => l.status === "active")
    .slice(0, 5);

  const openPipelineValue = orgLeads
    .filter((l) => l.status === "active")
    .reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

  const wonDeals = orgLeads.filter((l) => l.status === "won");
  const wonValue = wonDeals.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

  const sourceStats = new Map<string, { total: number; qualified: number }>();
  for (const l of orgLeads) {
    const entry = sourceStats.get(l.sourceName) ?? { total: 0, qualified: 0 };
    entry.total += 1;
    if (l.qualificationScore >= 60) entry.qualified += 1;
    sourceStats.set(l.sourceName, entry);
  }

  const contextSnapshot = {
    totalActiveLeads: orgLeads.filter((l) => l.status === "active").length,
    openPipelineValue,
    wonDealsCount: wonDeals.length,
    wonValue,
    dueFollowUpsCount: dueFollowUps.length,
    dueFollowUps: dueFollowUps.slice(0, 5).map((l) => ({
      id: l.id,
      name: `${l.firstName} ${l.lastName}`.trim(),
      company: l.company,
      score: l.qualificationScore,
      stage: l.stageId ? stageMap.get(l.stageId)?.name : "New",
    })),
    topScoredLeads: topScored.map((l) => ({
      id: l.id,
      name: `${l.firstName} ${l.lastName}`.trim(),
      company: l.company,
      score: l.qualificationScore,
      value: l.estimatedValue,
    })),
    sourceBreakdown: Array.from(sourceStats.entries()).map(([source, st]) => ({
      source,
      total: st.total,
      qualified: st.qualified,
    })),
  };

  const references: AssistantReference[] = [];
  const qLower = opts.question.toLowerCase();

  if (qLower.includes("follow") || qLower.includes("overdue") || qLower.includes("today")) {
    for (const l of dueFollowUps.slice(0, 5)) {
      references.push({
        type: "lead",
        id: l.id,
        label: `${l.firstName} ${l.lastName} (${l.company ?? "No company"})`,
      });
    }
  } else {
    for (const l of topScored.slice(0, 4)) {
      references.push({
        type: "lead",
        id: l.id,
        label: `${l.firstName} ${l.lastName} — ${l.qualificationScore}/100`,
      });
    }
  }

  const aiRes = await generateWithAiProvider({
    organizationId: opts.organizationId,
    userId: opts.userId,
    operation: "sales_assistant",
    model: opts.aiModel,
    systemInstruction:
      "You are the LeadPilot AI Sales Assistant. Answer ONLY using the verified organization database metrics provided below. Never invent numbers, leads, or revenue. Be concise, structured, and actionable.",
    prompt: `Verified organization metrics:\n${JSON.stringify(contextSnapshot, null, 2)}\n\nUser question: ${opts.question}`,
  });

  if (aiRes) {
    return {
      answer: aiRes.text,
      references,
      providerUsed: `gemini:${aiRes.model}`,
    };
  }

  // Deterministic database-backed response when Gemini is not configured
  let answer = "";
  if (qLower.includes("follow") || qLower.includes("overdue") || qLower.includes("today")) {
    if (dueFollowUps.length === 0) {
      answer = "There are currently 0 overdue or due follow-ups in your workspace.";
    } else {
      const lines = dueFollowUps.slice(0, 5).map(
        (l) =>
          `- **${l.firstName} ${l.lastName}** (${l.company || "N/A"}) — Score ${l.qualificationScore}/100, Est. ${formatCurrency(l.estimatedValue)}`
      );
      answer = `You have **${dueFollowUps.length} leads** needing follow-up:\n\n${lines.join("\n")}`;
    }
  } else if (qLower.includes("source")) {
    const lines = contextSnapshot.sourceBreakdown.map(
      (s) => `- **${s.source}**: ${s.qualified} qualified out of ${s.total} total leads`
    );
    answer = `Lead source performance from your database:\n\n${lines.join("\n")}`;
  } else if (qLower.includes("pipeline") || qLower.includes("value") || qLower.includes("won")) {
    answer = `Current pipeline snapshot:\n\n- **Open Pipeline Value (Estimated):** ${formatCurrency(openPipelineValue)} across ${contextSnapshot.totalActiveLeads} active leads\n- **Won Deal Value:** ${formatCurrency(wonValue)} across ${wonDeals.length} won deals`;
  } else {
    const lines = topScored.map(
      (l) =>
        `- **${l.firstName} ${l.lastName}** (${l.company || "N/A"}) — Score **${l.qualificationScore}/100**, Est. ${formatCurrency(l.estimatedValue)}`
    );
    answer = `Here is your live workspace summary:\n\n- **Active Leads:** ${contextSnapshot.totalActiveLeads}\n- **Open Pipeline (Estimated):** ${formatCurrency(openPipelineValue)}\n- **Follow-ups Due:** ${dueFollowUps.length}\n\n**Top Qualified Opportunities:**\n${lines.join("\n")}`;
  }

  return {
    answer,
    references,
    providerUsed: "database_analytics",
  };
}
