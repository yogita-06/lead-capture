"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Stepper } from "@/components/reactbits";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const WIZARD_STEPS = [
  { number: 1, title: "Business Info", subtitle: "Identity & timezone" },
  { number: 2, title: "Sales Preferences", subtitle: "ICP & criteria" },
  { number: 3, title: "Capture Channels", subtitle: "Forms & webhooks" },
  { number: 4, title: "Follow-up Rules", subtitle: "Approval & limits" },
  { number: 5, title: "Review & Launch", subtitle: "Confirm setup" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = React.useState(1);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    name: "",
    industry: "B2B Software & Services",
    website: "",
    timezone: "America/New_York",
    servicesOfferedText: "AI Lead Automation, Custom CRM, Growth Retainer",
    idealCustomer: "B2B teams with 10-250 employees seeking faster lead response",
    typicalBudget: "$5,000 - $25,000",
    qualificationCriteria: "Budget >= $3,000, clear timeline within 90 days",
    defaultDelayHours: 24,
    requireHumanApproval: true,
    dailySendingLimit: 50,
    preferredTone: "consultative",
  });

  React.useEffect(() => {
    fetch("/api/onboarding")
      .then((r) => {
        if (r.status === 401) {
          router.push("/login");
          return null;
        }
        return r.json();
      })
      .then((json) => {
        if (json?.ok && json.data?.organization) {
          const org = json.data.organization;
          setStep(org.onboardingStep || 1);
          setForm((prev) => ({
            ...prev,
            name: org.name || "",
            industry: org.industry || prev.industry,
            website: org.website || "",
            timezone: org.timezone || prev.timezone,
            servicesOfferedText:
              org.servicesOffered?.length > 0
                ? org.servicesOffered.join(", ")
                : prev.servicesOfferedText,
            idealCustomer: org.idealCustomer || prev.idealCustomer,
            typicalBudget: org.typicalBudget || prev.typicalBudget,
            qualificationCriteria: org.qualificationCriteria || prev.qualificationCriteria,
            defaultDelayHours: org.followUpSettings?.defaultDelayHours ?? 24,
            requireHumanApproval: org.followUpSettings?.requireHumanApproval ?? true,
            dailySendingLimit: org.followUpSettings?.dailySendingLimit ?? 50,
            preferredTone: org.followUpSettings?.preferredTone ?? "consultative",
          }));
        }
      });
  }, [router]);

  async function saveProgress(nextStep: number, completed = false) {
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: nextStep,
          completed,
          name: form.name,
          industry: form.industry,
          website: form.website,
          timezone: form.timezone,
          servicesOffered: form.servicesOfferedText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          idealCustomer: form.idealCustomer,
          typicalBudget: form.typicalBudget,
          qualificationCriteria: form.qualificationCriteria,
          followUpSettings: {
            defaultDelayHours: Number(form.defaultDelayHours),
            requireHumanApproval: form.requireHumanApproval,
            dailySendingLimit: Number(form.dailySendingLimit),
            preferredTone: form.preferredTone,
            businessHoursStart: "09:00",
            businessHoursEnd: "17:00",
          },
        }),
      });
      if (!res.ok) {
        toast({ title: "Save failed", type: "error" });
        return;
      }
      if (completed) {
        toast({ title: "Onboarding complete", description: "Welcome to your LeadPilot AI workspace." });
        router.push("/app");
      } else {
        setStep(nextStep);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-8">
        <BrandLogo href="/app" />
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push("/app")}>
            Skip to Dashboard
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <Stepper steps={WIZARD_STEPS} currentStep={step} />

        <div className="mt-8 rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-sm">
          {step === 1 && (
            <div className="space-y-4">
              <h1 className="text-lg font-bold text-foreground">Step 1: Business Information</h1>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium mb-1">Business Name</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Industry</label>
                  <Input
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Website</label>
                  <Input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Timezone</label>
                  <Select
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  >
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h1 className="text-lg font-bold text-foreground">Step 2: Sales Preferences</h1>
              <div>
                <label className="block text-xs font-medium mb-1">Services Offered (comma-separated)</label>
                <Input
                  value={form.servicesOfferedText}
                  onChange={(e) => setForm({ ...form, servicesOfferedText: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Ideal Customer Profile</label>
                <Textarea
                  rows={2}
                  value={form.idealCustomer}
                  onChange={(e) => setForm({ ...form, idealCustomer: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium mb-1">Typical Project Budget</label>
                  <Input
                    value={form.typicalBudget}
                    onChange={(e) => setForm({ ...form, typicalBudget: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Qualification Criteria</label>
                  <Input
                    value={form.qualificationCriteria}
                    onChange={(e) => setForm({ ...form, qualificationCriteria: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h1 className="text-lg font-bold text-foreground">Step 3: Capture Channels</h1>
              <p className="text-sm text-muted">
                Your workspace supports Manual Entry, Embeddable Website Forms, Authenticated Webhooks
                (<code className="text-xs">/api/webhooks/leads</code>), CSV Imports, and Google Sheets.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {["Website Lead Form", "n8n Webhook API", "CSV Bulk Import", "Manual CRM Entry"].map(
                  (ch) => (
                    <div
                      key={ch}
                      className="flex items-center gap-2.5 rounded-lg border border-border bg-background p-3.5 text-sm font-medium"
                    >
                      <CheckCircle2 className="h-4 w-4 text-success" />
                      {ch}
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h1 className="text-lg font-bold text-foreground">Step 4: Follow-Up Settings</h1>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Default Delay (Hours)</label>
                  <Input
                    type="number"
                    min={1}
                    max={168}
                    value={form.defaultDelayHours}
                    onChange={(e) => setForm({ ...form, defaultDelayHours: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Daily Sending Limit</label>
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={form.dailySendingLimit}
                    onChange={(e) => setForm({ ...form, dailySendingLimit: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Preferred Tone</label>
                  <Select
                    value={form.preferredTone}
                    onChange={(e) => setForm({ ...form, preferredTone: e.target.value })}
                  >
                    <option value="consultative">Consultative</option>
                    <option value="executive">Executive</option>
                    <option value="friendly">Friendly</option>
                    <option value="concise">Concise</option>
                  </Select>
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={form.requireHumanApproval}
                  onChange={(e) => setForm({ ...form, requireHumanApproval: e.target.checked })}
                />
                <span>Require human approval before any follow-up is sent (recommended)</span>
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h1 className="text-lg font-bold text-foreground">Step 5: Review &amp; Launch</h1>
              <div className="rounded-xl border border-border bg-background p-4 space-y-2 text-sm">
                <div><span className="text-muted">Business:</span> <strong>{form.name}</strong> ({form.industry})</div>
                <div><span className="text-muted">Services:</span> {form.servicesOfferedText}</div>
                <div><span className="text-muted">Typical Budget:</span> {form.typicalBudget}</div>
                <div>
                  <span className="text-muted">Follow-up Mode:</span>{" "}
                  {form.requireHumanApproval ? "Draft-first with Human Approval" : "Authorized Auto-Send"}
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
            <Button
              variant="outline"
              disabled={step <= 1 || saving}
              onClick={() => saveProgress(step - 1)}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            {step < 5 ? (
              <Button disabled={saving} onClick={() => saveProgress(step + 1)}>
                {saving ? "Saving..." : "Save & Continue"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button disabled={saving} onClick={() => saveProgress(5, true)}>
                {saving ? "Finishing..." : "Complete Setup & Open Dashboard"}
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
