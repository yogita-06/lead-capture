"use client";

import * as React from "react";
import { CheckCircle2, Sparkles, ArrowRight, Mail, ShieldCheck, Kanban } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShinyText } from "@/components/reactbits";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    id: 0,
    label: "1. Lead Submitted",
    icon: ArrowRight,
    badge: "Website Form",
    title: "Inbound inquiry captured from Apex Digital sample form",
    detail:
      "Elena Vance (VP of Operations, Northstar Logistics) submitted a request for AI Lead Automation with a $15,000–$35,000 budget and 1-month timeline.",
    metrics: [
      { label: "Source", value: "Website Form" },
      { label: "Consent", value: "Verified" },
      { label: "Duplicates", value: "None" },
    ],
  },
  {
    id: 1,
    label: "2. AI Qualification",
    icon: Sparkles,
    badge: "Score: 91 / 100 (Hot)",
    title: "Structured scoring & buying-signal extraction",
    detail:
      "Deterministic weights + Gemini analysis evaluated service fit (24/25), purchase intent (23/25), budget alignment (19/20), urgency (17/20), and completeness (8/10).",
    metrics: [
      { label: "Classification", value: "Hot" },
      { label: "Confidence", value: "92%" },
      { label: "Next Action", value: "Discovery call within 2h" },
    ],
  },
  {
    id: 2,
    label: "3. CRM Update",
    icon: Kanban,
    badge: "Stage: Qualified",
    title: "Lead persisted & routed to sales rep",
    detail:
      "Record created in PostgreSQL with full audit trail, estimated value ($24,000), and automatic assignment to Jordan Mercer.",
    metrics: [
      { label: "Pipeline Stage", value: "Qualified" },
      { label: "Est. Value", value: "$24,000" },
      { label: "Owner", value: "Jordan Mercer" },
    ],
  },
  {
    id: 3,
    label: "4. Follow-up Draft",
    icon: Mail,
    badge: "Draft Generated",
    title: "Personalized outreach draft ready for review",
    detail:
      "\"Hi Elena, Thank you for sharing Northstar Logistics' automation goals. Based on your 1-month timeline, I'd love to walk through a tailored implementation plan this Thursday...\"",
    metrics: [
      { label: "Tone", value: "Consultative" },
      { label: "Status", value: "Awaiting Approval" },
      { label: "Auto-Send", value: "Disabled (Draft-First)" },
    ],
  },
  {
    id: 4,
    label: "5. Staff Approval",
    icon: ShieldCheck,
    badge: "Human-in-the-Loop",
    title: "Sales rep edits, approves, and schedules delivery",
    detail:
      "Nothing leaves the workspace without explicit authorization. Approved messages respect opt-out lists, consent flags, and daily sending caps.",
    metrics: [
      { label: "Approved By", value: "Jordan Mercer" },
      { label: "Idempotency", value: "Protected" },
      { label: "Delivery", value: "Simulated / Resend" },
    ],
  },
  {
    id: 5,
    label: "6. Sales Pipeline",
    icon: CheckCircle2,
    badge: "Meeting Scheduled",
    title: "Pipeline & analytics update in real time",
    detail:
      "Lead advances to Meeting Scheduled, discovery call is logged, follow-up sequence automatically pauses on booking, and dashboard KPIs reflect the update.",
    metrics: [
      { label: "Stage", value: "Meeting Scheduled" },
      { label: "Sequence", value: "Auto-stopped (Booked)" },
      { label: "Audit Log", value: "Recorded" },
    ],
  },
];

export function InteractiveDemo() {
  const [active, setActive] = React.useState(0);
  const step = STEPS[active];

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <ShinyText text="INTERACTIVE WORKFLOW PREVIEW (FICTIONAL SAMPLE DATA)" className="text-xs tracking-wider uppercase" />
          <h3 className="mt-1 text-lg font-semibold text-foreground">
            End-to-End Lead Lifecycle
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActive((prev) => (prev === 0 ? STEPS.length - 1 : prev - 1))}
          >
            Previous
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActive((prev) => (prev + 1) % STEPS.length)}
          >
            Next Step
          </Button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((s, idx) => {
          const Icon = s.icon;
          const isCurrent = idx === active;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActive(idx)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer",
                isCurrent
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-background text-muted hover:bg-elevated hover:text-foreground"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5 shrink-0", isCurrent ? "text-primary" : "text-muted")} />
              <span className="truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 rounded-xl border border-border bg-background p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-base font-semibold text-foreground">{step.title}</h4>
          <Badge variant="primary">{step.badge}</Badge>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">{step.detail}</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {step.metrics.map((m) => (
            <div key={m.label} className="rounded-lg border border-border bg-surface px-3.5 py-2.5">
              <div className="text-xs text-muted">{m.label}</div>
              <div className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                {m.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
