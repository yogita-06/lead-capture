"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatCurrency, formatPercent } from "@/lib/utils";

interface AnalyticsData {
  kpis: {
    totalLeads: number;
    qualifiedLeads: number;
    conversionRate: number;
    openPipelineValue: number;
    wonDealValue: number;
  };
  sourceDistribution: Array<{ name: string; count: number; qualified: number }>;
  qualificationDistribution: Array<{ name: string; count: number }>;
  followUpOutcomes: Array<{ status: string; count: number }>;
  repPerformance: Array<{ name: string; leads: number; won: number; value: number }>;
}

export default function AnalyticsPage() {
  const [range, setRange] = React.useState("30d");
  const [data, setData] = React.useState<AnalyticsData | null>(null);

  React.useEffect(() => {
    fetch(`/api/analytics?range=${range}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) setData(json.data);
      });
  }, [range]);

  function exportReport() {
    if (!data) return;
    const rows = [
      ["Source", "Total Leads", "Qualified Leads"],
      ...data.sourceDistribution.map((s) => [s.name, String(s.count), String(s.qualified)]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leadpilot-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!data) return <div className="p-8 text-center text-sm text-muted">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Sales Analytics</h1>
          <p className="text-xs text-muted">
            Distinguishes estimated open pipeline ({formatCurrency(data.kpis.openPipelineValue)}) from won deal value ({formatCurrency(data.kpis.wonDealValue)}).
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-36">
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
          <Button variant="outline" size="sm" onClick={exportReport}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Lead Source Performance" description="Total vs. qualified leads by source" />
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.sourceDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "var(--chart-tooltip-bg)", borderColor: "var(--chart-tooltip-border)" }} />
                <Bar dataKey="count" name="Total" fill="#6366F1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="qualified" name="Qualified" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Qualification Distribution" description={`Overall conversion rate: ${formatPercent(data.kpis.conversionRate)}`} />
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.qualificationDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "var(--chart-tooltip-bg)", borderColor: "var(--chart-tooltip-border)" }} />
                <Bar dataKey="count" name="Leads" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title="Representative Performance" />
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted">
                <tr>
                  <th className="py-2 pr-4">Representative</th>
                  <th className="py-2 pr-4">Assigned Leads</th>
                  <th className="py-2 pr-4">Won Deals</th>
                  <th className="py-2">Won Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.repPerformance.map((rep) => (
                  <tr key={rep.name}>
                    <td className="py-2.5 pr-4 font-medium">{rep.name}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{rep.leads}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{rep.won}</td>
                    <td className="py-2.5 tabular-nums font-semibold">{formatCurrency(rep.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
