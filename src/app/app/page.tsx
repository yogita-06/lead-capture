"use client";

import * as React from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Clock,
  DollarSign,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { AnimatedList, CountUp } from "@/components/reactbits";
import { formatCurrency, formatRelativeDate } from "@/lib/utils";

interface DashboardData {
  kpis: {
    totalLeads: number;
    qualifiedLeads: number;
    conversionRate: number;
    openPipelineValue: number;
    wonDealValue: number;
    followUpsDue: number;
  };
  timeSeries: Array<{ date: string; leads: number; qualified: number; wonValue: number }>;
  sourceDistribution: Array<{ name: string; count: number; qualified: number }>;
  stageFunnel: Array<{ name: string; color: string; count: number; value: number }>;
  qualificationDistribution: Array<{ name: string; count: number }>;
  recentLeads: Array<{
    id: string;
    firstName: string;
    lastName: string;
    company: string | null;
    qualificationScore: number;
    classification: string;
    estimatedValue: number;
    sourceName: string;
    createdAt: string;
  }>;
  highPriorityLeads: Array<{
    id: string;
    firstName: string;
    lastName: string;
    company: string | null;
    qualificationScore: number;
    estimatedValue: number;
  }>;
  recentActivities: Array<{
    id: string;
    title: string;
    description: string | null;
    createdAt: string;
  }>;
  workflowLogs: Array<{
    id: string;
    status: string;
    executedAt: string;
  }>;
}

export default function DashboardPage() {
  const [range, setRange] = React.useState("30d");
  const [source, setSource] = React.useState("all");
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/analytics?range=${range}&source=${encodeURIComponent(source)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) {
          setData(json.data);
          setError(null);
        } else {
          setError(json.error?.message || "Failed to load dashboard");
        }
      })
      .catch(() => setError("Network error loading analytics"))
      .finally(() => setLoading(false));
  }, [range, source]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-danger/30 bg-surface p-6 text-sm text-danger">
        {error || "Unable to load dashboard metrics."}
      </div>
    );
  }

  const kpiCards = [
    { label: "Total Leads", value: data.kpis.totalLeads, icon: Users, format: "int" },
    { label: "Qualified Leads", value: data.kpis.qualifiedLeads, icon: Sparkles, format: "int" },
    { label: "Conversion Rate", value: data.kpis.conversionRate, icon: TrendingUp, format: "pct" },
    { label: "Open Pipeline (Est.)", value: data.kpis.openPipelineValue, icon: Target, format: "usd" },
    { label: "Won Deal Value", value: data.kpis.wonDealValue, icon: DollarSign, format: "usd" },
    { label: "Follow-ups Due", value: data.kpis.followUpsDue, icon: Clock, format: "int" },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Executive Sales Overview
          </h1>
          <p className="text-xs text-muted">
            All metrics computed live from your organization&apos;s PostgreSQL records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Filter date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="w-36"
          >
            <option value="1d">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>

          <Select
            aria-label="Filter lead source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-40"
          >
            <option value="all">All Sources</option>
            <option value="Website Form">Website Form</option>
            <option value="n8n Webhook">n8n Webhook</option>
            <option value="CSV Import">CSV Import</option>
            <option value="Google Sheets">Google Sheets</option>
            <option value="Manual Entry">Manual Entry</option>
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">{kpi.label}</span>
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2.5 text-2xl font-bold text-foreground tabular-nums">
                  {kpi.format === "usd" ? (
                    <CountUp value={kpi.value} prefix="$" />
                  ) : kpi.format === "pct" ? (
                    <CountUp value={kpi.value} suffix="%" decimals={1} />
                  ) : (
                    <CountUp value={kpi.value} />
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Lead Acquisition & Qualification"
            description="Daily inbound leads vs. qualified opportunities"
          />
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="date" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--chart-tooltip-bg)",
                    borderColor: "var(--chart-tooltip-border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="leads"
                  name="Total Leads"
                  stroke="#6366F1"
                  fill="#6366F1"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="qualified"
                  name="Qualified"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Sales Pipeline Funnel"
            description="Lead count across active pipeline stages"
          />
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.stageFunnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "var(--text-secondary)", fontSize: 10 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={50}
                />
                <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--chart-tooltip-bg)",
                    borderColor: "var(--chart-tooltip-border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name="Deals" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Lists Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="High-Priority Opportunities"
            description="Top active leads ranked by qualification score"
            action={
              <Link href="/app/leads" className="text-xs font-medium text-primary hover:underline">
                View all leads
              </Link>
            }
          />
          <CardContent className="divide-y divide-border p-0">
            {data.highPriorityLeads.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted">
                No active leads in this date range.
              </p>
            ) : (
              data.highPriorityLeads.map((l) => (
                <Link
                  key={l.id}
                  href={`/app/leads/${l.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-elevated/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-foreground truncate">
                      {l.firstName} {l.lastName}
                    </div>
                    <div className="text-xs text-muted truncate">
                      {l.company || "Individual"}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold tabular-nums text-foreground">
                      {formatCurrency(l.estimatedValue)}
                    </span>
                    <Badge variant={l.qualificationScore >= 75 ? "success" : "primary"}>
                      {l.qualificationScore}/100
                    </Badge>
                    <ArrowUpRight className="h-4 w-4 text-muted" />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Recent Activity"
            description="Latest persisted workspace events"
          />
          <CardContent>
            {data.recentActivities.length === 0 ? (
              <p className="text-center text-xs text-muted py-4">No recent activity.</p>
            ) : (
              <AnimatedList
                items={data.recentActivities.slice(0, 6).map((act) => ({
                  id: act.id,
                  content: (
                    <div className="rounded-lg border border-border bg-background p-2.5 text-xs">
                      <div className="font-medium text-foreground">{act.title}</div>
                      {act.description && (
                        <div className="mt-0.5 text-muted line-clamp-1">{act.description}</div>
                      )}
                      <div className="mt-1 text-[10px] text-muted">
                        {formatRelativeDate(act.createdAt)}
                      </div>
                    </div>
                  ),
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
