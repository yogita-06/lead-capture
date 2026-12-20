"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Send } from "lucide-react";
import { BrandLogo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ClickSpark } from "@/components/reactbits";

interface FormConfig {
  name: string;
  headline: string;
  description: string;
  successMessage: string;
  services: string[];
  requireConsent: boolean;
}

export default function PublicLeadFormPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-sm text-muted">
          Loading inquiry form...
        </div>
      }
    >
      <PublicLeadFormContent />
    </React.Suspense>
  );
}

function PublicLeadFormContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [formConfig, setFormConfig] = React.useState<FormConfig | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [submittedResult, setSubmittedResult] = React.useState<{
    message: string;
    score: number;
    classification: string;
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    company: "",
    website: "",
    serviceInterested: "",
    budgetRange: "$3,000 - $8,000",
    timeline: "Within 1 month",
    message: "",
    consentGiven: false,
    honeypot: "",
  });

  React.useEffect(() => {
    fetch(`/api/public/forms/${slug}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.ok && json.data?.form) {
          setFormConfig(json.data.form);
          setForm((prev) => ({
            ...prev,
            serviceInterested: json.data.form.services?.[0] || "",
          }));
        } else {
          setError(json.error?.message || "Form not found");
        }
      })
      .catch(() => setError("Unable to load form"))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/forms/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message || "Failed to submit inquiry");
        return;
      }
      setSubmittedResult(json.data);
    } catch {
      setError("Network error while submitting form");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-8">
        <BrandLogo href="/" />
        <div className="flex items-center gap-3">
          <Link href="/" className="text-xs text-muted hover:text-foreground">
            Back to Home
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10">
        {loading ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-muted">
            Loading inquiry form...
          </div>
        ) : error && !formConfig ? (
          <div className="rounded-2xl border border-danger/30 bg-surface p-8 text-center text-sm text-danger">
            {error}
          </div>
        ) : submittedResult ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-foreground">Inquiry Received</h1>
            <p className="mt-2 text-sm text-muted">{submittedResult.message}</p>
            <div className="mt-6 rounded-xl border border-border bg-background p-4 text-xs text-muted">
              Instant Qualification Result:{" "}
              <span className="font-semibold text-foreground">
                {submittedResult.score}/100 ({submittedResult.classification.toUpperCase()})
              </span>
            </div>
            <div className="mt-6 flex justify-center gap-3">
              <Button variant="outline" onClick={() => setSubmittedResult(null)}>
                Submit Another Inquiry
              </Button>
              <Link href="/login">
                <Button>View in CRM Demo</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-sm">
            <h1 className="text-xl font-bold text-foreground">{formConfig?.headline}</h1>
            <p className="mt-1 text-sm text-muted">{formConfig?.description}</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Honeypot spam field */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.honeypot}
                onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-first" className="block text-xs font-medium text-foreground mb-1">
                    First Name *
                  </label>
                  <Input
                    id="f-first"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="f-last" className="block text-xs font-medium text-foreground mb-1">
                    Last Name
                  </label>
                  <Input
                    id="f-last"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-email" className="block text-xs font-medium text-foreground mb-1">
                    Work Email *
                  </label>
                  <Input
                    id="f-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="f-phone" className="block text-xs font-medium text-foreground mb-1">
                    Phone
                  </label>
                  <Input
                    id="f-phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-company" className="block text-xs font-medium text-foreground mb-1">
                    Company
                  </label>
                  <Input
                    id="f-company"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="f-service" className="block text-xs font-medium text-foreground mb-1">
                    Service Interested In
                  </label>
                  <Select
                    id="f-service"
                    value={form.serviceInterested}
                    onChange={(e) => setForm({ ...form, serviceInterested: e.target.value })}
                  >
                    {(formConfig?.services || ["AI Lead Automation"]).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-budget" className="block text-xs font-medium text-foreground mb-1">
                    Estimated Budget
                  </label>
                  <Select
                    id="f-budget"
                    value={form.budgetRange}
                    onChange={(e) => setForm({ ...form, budgetRange: e.target.value })}
                  >
                    <option value="$1,500 - $3,000">$1,500 - $3,000</option>
                    <option value="$3,000 - $8,000">$3,000 - $8,000</option>
                    <option value="$8,000 - $15,000">$8,000 - $15,000</option>
                    <option value="$15,000 - $35,000">$15,000 - $35,000</option>
                    <option value="$35,000+">$35,000+</option>
                  </Select>
                </div>
                <div>
                  <label htmlFor="f-timeline" className="block text-xs font-medium text-foreground mb-1">
                    Project Timeline
                  </label>
                  <Select
                    id="f-timeline"
                    value={form.timeline}
                    onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                  >
                    <option value="Immediate (2 weeks)">Immediate (2 weeks)</option>
                    <option value="Within 1 month">Within 1 month</option>
                    <option value="1-3 months">1-3 months</option>
                    <option value="3-6 months">3-6 months</option>
                    <option value="Exploring">Exploring</option>
                  </Select>
                </div>
              </div>

              <div>
                <label htmlFor="f-msg" className="block text-xs font-medium text-foreground mb-1">
                  Project Requirements
                </label>
                <Textarea
                  id="f-msg"
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Tell us about your current workflow, goals, and key challenges..."
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentGiven}
                  onChange={(e) => setForm({ ...form, consentGiven: e.target.checked })}
                  required={formConfig?.requireConsent}
                  className="mt-0.5 rounded border-border"
                />
                <span>
                  I consent to receive follow-up communications regarding this inquiry.
                </span>
              </label>

              {error && (
                <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                  {error}
                </div>
              )}

              <ClickSpark className="w-full">
                <Button type="submit" className="w-full" disabled={submitting}>
                  <Send className="h-4 w-4" />
                  {submitting ? "Submitting & Qualifying..." : "Submit Inquiry"}
                </Button>
              </ClickSpark>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
