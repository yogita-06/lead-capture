import { NextRequest } from "next/server";
import { and, asc, desc, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  emailDrafts,
  leads,
  organizationMembers,
  pipelineStages,
  users,
  workflowExecutionLogs,
} from "@/db/schema";
import { apiError, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const range = req.nextUrl.searchParams.get("range") || "30d";
    const sourceFilter = req.nextUrl.searchParams.get("source") || "all";

    const days = range === "1d" ? 1 : range === "7d" ? 7 : range === "90d" ? 90 : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const conditions = [
      eq(leads.organizationId, ctx.organization.id),
      ne(leads.status, "archived"),
      gte(leads.createdAt, since),
    ];
    if (sourceFilter !== "all") {
      conditions.push(eq(leads.sourceName, sourceFilter));
    }

    const [orgLeads, stages, drafts, recentActivities, wfLogs, orgUsers] = await Promise.all([
      db
        .select()
        .from(leads)
        .where(and(...conditions))
        .orderBy(desc(leads.createdAt)),
      db
        .select()
        .from(pipelineStages)
        .where(eq(pipelineStages.organizationId, ctx.organization.id))
        .orderBy(asc(pipelineStages.position)),
      db
        .select()
        .from(emailDrafts)
        .where(eq(emailDrafts.organizationId, ctx.organization.id)),
      db
        .select()
        .from(activities)
        .where(eq(activities.organizationId, ctx.organization.id))
        .orderBy(desc(activities.createdAt))
        .limit(12),
      db
        .select()
        .from(workflowExecutionLogs)
        .where(eq(workflowExecutionLogs.organizationId, ctx.organization.id))
        .orderBy(desc(workflowExecutionLogs.executedAt))
        .limit(10),
      db
        .select({ id: users.id, name: users.name })
        .from(organizationMembers)
        .innerJoin(users, eq(organizationMembers.userId, users.id))
        .where(eq(organizationMembers.organizationId, ctx.organization.id)),
    ]);

    const now = new Date();
    const totalLeads = orgLeads.length;
    const qualifiedLeads = orgLeads.filter((l) => l.qualificationScore >= 60).length;
    const wonLeads = orgLeads.filter((l) => l.status === "won");
    const activeLeads = orgLeads.filter((l) => l.status === "active");
    const conversionRate = totalLeads > 0 ? (wonLeads.length / totalLeads) * 100 : 0;
    const openPipelineValue = activeLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0);
    const wonDealValue = wonLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0);
    const followUpsDue = activeLeads.filter(
      (l) => l.nextFollowUpAt && new Date(l.nextFollowUpAt) <= now
    ).length;

    // Time series by date
    const byDate = new Map<string, { date: string; leads: number; qualified: number; wonValue: number }>();
    for (let d = Math.min(days, 30) - 1; d >= 0; d--) {
      const dt = new Date(Date.now() - d * 24 * 60 * 60 * 1000);
      const key = dt.toISOString().slice(5, 10);
      byDate.set(key, { date: key, leads: 0, qualified: 0, wonValue: 0 });
    }
    for (const l of orgLeads) {
      const key = new Date(l.createdAt).toISOString().slice(5, 10);
      const bucket = byDate.get(key);
      if (bucket) {
        bucket.leads += 1;
        if (l.qualificationScore >= 60) bucket.qualified += 1;
        if (l.status === "won") bucket.wonValue += l.estimatedValue || 0;
      }
    }

    // Source distribution
    const sourceMap = new Map<string, { name: string; count: number; qualified: number }>();
    for (const l of orgLeads) {
      const entry = sourceMap.get(l.sourceName) ?? { name: l.sourceName, count: 0, qualified: 0 };
      entry.count += 1;
      if (l.qualificationScore >= 60) entry.qualified += 1;
      sourceMap.set(l.sourceName, entry);
    }

    // Pipeline funnel
    const stageFunnel = stages.map((st) => {
      const inStage = orgLeads.filter((l) => l.stageId === st.id);
      return {
        name: st.name,
        color: st.color,
        count: inStage.length,
        value: inStage.reduce((s, l) => s + (l.estimatedValue || 0), 0),
      };
    });

    // Qualification breakdown
    const qualLevels = ["hot", "warm", "cold", "needs_review", "invalid"].map((cls) => ({
      name: cls.replace("_", " ").toUpperCase(),
      count: orgLeads.filter((l) => l.classification === cls).length,
    }));

    // Follow-up outcomes
    const followUpOutcomes = ["draft", "approved", "scheduled", "sent", "failed"].map((st) => ({
      status: st.toUpperCase(),
      count: drafts.filter((d) => d.status === st).length,
    }));

    // Rep performance
    const userMap = new Map(orgUsers.map((u) => [u.id, u.name]));
    const repMap = new Map<string, { name: string; leads: number; won: number; value: number }>();
    for (const l of orgLeads) {
      const repName = l.assignedToId ? userMap.get(l.assignedToId) || "Team Member" : "Unassigned";
      const entry = repMap.get(repName) ?? { name: repName, leads: 0, won: 0, value: 0 };
      entry.leads += 1;
      if (l.status === "won") {
        entry.won += 1;
        entry.value += l.estimatedValue || 0;
      }
      repMap.set(repName, entry);
    }

    return apiSuccess({
      kpis: {
        totalLeads,
        qualifiedLeads,
        conversionRate,
        openPipelineValue,
        wonDealValue,
        followUpsDue,
      },
      timeSeries: Array.from(byDate.values()),
      sourceDistribution: Array.from(sourceMap.values()),
      stageFunnel,
      qualificationDistribution: qualLevels,
      followUpOutcomes,
      repPerformance: Array.from(repMap.values()),
      recentLeads: orgLeads.slice(0, 6),
      highPriorityLeads: orgLeads
        .filter((l) => l.status === "active")
        .sort((a, b) => b.qualificationScore - a.qualificationScore)
        .slice(0, 5),
      dueFollowUpsList: activeLeads
        .filter((l) => l.nextFollowUpAt && new Date(l.nextFollowUpAt) <= now)
        .slice(0, 5),
      recentActivities,
      workflowLogs: wfLogs,
    });
  } catch (err) {
    return apiError(err);
  }
}
