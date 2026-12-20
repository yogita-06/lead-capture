"use client";

import * as React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatCurrency, formatPercent } from "@/lib/utils";

export default function ReportsPage() {
  const [data, setData] = React.useState<{
    kpis: {
      totalLeads: number;
      qualifiedLeads: number;
      conversionRate: number;
      openPipelineValue: number;
      wonDealValue: number;
    };
    followUpOutcomes: Array<{ status: string; count: number }>;
  } | null>(null);

  React.useEffect(() => {
    fetch("/api/analytics?range=30d")
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) setData(json.data);
      });
  }, []);

  if (!data) return <div className="p-8 text-center text-sm text-muted">Loading report...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Executive Reports</h1>
        <p className="text-xs text-muted">30-day summary of lead acquisition, pipeline health, and follow-up execution.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4"><div className="text-xs text-muted">Total Captured</div><div className="mt-1 text-2xl font-bold tabular-nums">{data.kpis.totalLeads}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted">Qualified (60+)</div><div className="mt-1 text-2xl font-bold tabular-nums">{data.kpis.qualifiedLeads}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted">Win Rate</div><div className="mt-1 text-2xl font-bold tabular-nums">{formatPercent(data.kpis.conversionRate)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs text-muted">Won Contract Value</div><div className="mt-1 text-2xl font-bold tabular-nums">{formatCurrency(data.kpis.wonDealValue)}</div></CardContent></Card>
      </div>

      <Card>
        <CardHeader title="Follow-up Draft & Delivery Outcomes" />
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {data.followUpOutcomes.map((o) => (
            <div key={o.status} className="rounded-lg border border-border bg-background p-3">
              <div className="text-xs text-muted">{o.status}</div>
              <div className="mt-1 text-lg font-bold tabular-nums">{o.count}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
