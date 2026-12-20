"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Calendar,
  Check,
  ChevronDown,
  Inbox,
  Kanban,
  Layers,
  Menu,
  Shield,
  Sparkles,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Aurora,
  BlurText,
  Magnet,
  ScrollReveal,
  ShinyText,
  SplitText,
  SpotlightCard,
} from "@/components/reactbits";
import { InteractiveDemo } from "@/components/marketing/interactive-demo";

const CAPABILITIES = [
  {
    icon: Inbox,
    title: "Unified Lead Capture",
    description:
      "Capture inquiries from embeddable website forms, authenticated webhooks, and CSV imports with automatic duplicate detection.",
  },
  {
    icon: Sparkles,
    title: "AI Lead Qualification",
    description:
      "Combine deterministic organization scoring weights with Google Gemini requirement analysis (deterministic fallback in demo mode).",
  },
  {
    icon: Kanban,
    title: "Smart CRM & Visual Pipeline",
    description:
      "Manage leads in a server-paginated TanStack data table and accessible drag-and-drop Kanban pipeline with persistent stage history.",
  },
  {
    icon: Bot,
    title: "Follow-Up Automation",
    description:
      "Generate tailored follow-up drafts, enforce human-in-the-loop approval, and run database-backed multi-step sequences with stop conditions.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Sales Analytics",
    description:
      "Track acquisition, qualification distribution, stage conversion, rep performance, and estimated vs. won deal value from live database queries.",
  },
  {
    icon: Calendar,
    title: "Appointments & Scheduling",
    description:
      "Schedule lead-linked discovery calls with timezone support and conflict checking (Google Calendar OAuth available for custom client setup).",
  },
  {
    icon: Workflow,
    title: "Workflow & n8n Integrations",
    description:
      "Trigger business rules automatically and forward qualified leads to authenticated n8n webhooks or Resend (simulated in demo mode).",
  },
  {
    icon: Users,
    title: "Multi-Tenant Team Collaboration",
    description:
      "Isolate organization workspaces with server-enforced Owner, Administrator, Sales Representative, and Viewer role permissions.",
  },
];

const INDUSTRIES = [
  "Real Estate Agencies",
  "Marketing & Creative Agencies",
  "Home Service Businesses",
  "Management & Strategy Consulting",
  "Software Development Agencies",
  "B2B Professional Services",
];

const FAQS = [
  {
    q: "What is LeadPilot AI?",
    a: "LeadPilot AI is a multi-tenant AI lead capture, qualification, CRM pipeline, and human-approved follow-up automation platform built with Next.js, TypeScript, Drizzle ORM, PostgreSQL, and Google Gemini.",
  },
  {
    q: "How does lead qualification work?",
    a: "Each incoming lead is evaluated against configurable organization weights (service suitability, purchase intent, budget, urgency, contact completeness) paired with Gemini structured analysis—with a deterministic fallback when no external AI key is configured.",
  },
  {
    q: "Can I connect my existing CRM or n8n workflows?",
    a: "Yes. LeadPilot AI includes authenticated inbound lead webhooks with idempotency keys, outbound n8n webhook triggers, CSV import/export, and a Resend email adapter (simulated in demo mode). Google Calendar, Google Sheets, and HubSpot sync are available as custom client implementation modules and are not active in the public demo.",
  },
  {
    q: "Can the system send follow-up emails automatically?",
    a: "By default, LeadPilot AI operates in a draft-first, human-approved workflow so your team reviews and approves AI-generated drafts before delivery. Demo mode safely simulates all external sends.",
  },
  {
    q: "What AI provider is supported?",
    a: "Google Gemini is the primary AI provider via a configurable provider abstraction with Zod schema validation, per-organization daily usage caps, and prompt-injection defenses.",
  },
  {
    q: "Can agencies customize the platform?",
    a: "Yes. Organizations can configure their brand name, primary accent color, scoring weights, pipeline stages, email templates, and public capture forms.",
  },
  {
    q: "Are hosting and external API costs included?",
    a: "No. Self-hosted and custom agency deployments use your own Neon PostgreSQL, Vercel, Gemini API, and Resend/Google Workspace accounts so you maintain full ownership and cost control.",
  },
  {
    q: "How is business data protected?",
    a: "Every query is scoped to the authenticated organization ID on the server, passwords are hashed with bcrypt, sessions use signed HttpOnly cookies, and lead submissions are treated as untrusted data.",
  },
];

export default function MarketingHomePage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [demoLoading, setDemoLoading] = React.useState(false);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);

  async function handleLaunchDemo() {
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      if (res.ok) {
        router.push("/app");
      }
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo href="/" />

          <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
            <a href="#product" className="text-sm text-muted hover:text-foreground transition-colors">
              Product
            </a>
            <a href="#features" className="text-sm text-muted hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#integrations" className="text-sm text-muted hover:text-foreground transition-colors">
              Integrations
            </a>
            <a href="#pricing" className="text-sm text-muted hover:text-foreground transition-colors">
              Pricing
            </a>
            <Link href="/docs" className="text-sm text-muted hover:text-foreground transition-colors">
              Documentation
            </Link>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Login
              </Button>
            </Link>
            <Button
              variant="primary"
              size="sm"
              onClick={handleLaunchDemo}
              disabled={demoLoading}
            >
              {demoLoading ? "Starting Demo..." : "Try Live Demo"}
            </Button>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded-lg border border-border p-2 text-foreground"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-border bg-surface px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm">
              <a href="#product" onClick={() => setMobileMenuOpen(false)} className="text-muted hover:text-foreground">
                Product
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="text-muted hover:text-foreground">
                Features
              </a>
              <a href="#integrations" onClick={() => setMobileMenuOpen(false)} className="text-muted hover:text-foreground">
                Integrations
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="text-muted hover:text-foreground">
                Pricing
              </a>
              <Link href="/docs" className="text-muted hover:text-foreground">
                Documentation
              </Link>
              <div className="flex gap-2 pt-2">
                <Link href="/login" className="flex-1">
                  <Button variant="outline" className="w-full">
                    Login
                  </Button>
                </Link>
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={handleLaunchDemo}
                  disabled={demoLoading}
                >
                  {demoLoading ? "Loading..." : "Try Live Demo"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border py-16 sm:py-24">
        <Aurora />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="primary" className="mb-5">
              <Sparkles className="h-3 w-3" />
              <ShinyText text="Capture every opportunity. Qualify smarter. Follow up faster." />
            </Badge>

            <h1 className="font-[var(--font-display)] text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              <BlurText text="Turn Every Inquiry Into a Sales Opportunity." />
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Capture leads from multiple channels, qualify opportunities using AI, and manage
              personalized follow-ups from one intelligent workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Magnet>
                <Button
                  size="lg"
                  onClick={handleLaunchDemo}
                  disabled={demoLoading}
                  className="px-6"
                >
                  {demoLoading ? "Launching Workspace..." : "Try Live Demo"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Magnet>
              <Link href="/forms/apex-digital-demo">
                <Button variant="outline" size="lg">
                  Book a Personalized Demo
                </Button>
              </Link>
            </div>
            <p className="mt-3 text-xs text-muted">
              No credit card required · Interactive demo uses clearly labeled fictional sample data
            </p>
          </div>

          {/* Dashboard Preview Cards (Fictional Sample Data) */}
          <div className="mt-14 rounded-2xl border border-border bg-surface p-4 sm:p-6 shadow-lg">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                <span className="text-xs font-medium text-foreground">
                  LeadPilot AI Workspace Preview — Apex Digital Studio (Fictional Sample)
                </span>
              </div>
              <Badge variant="neutral">Live Interactive Demo Available</Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">New Lead Captured</span>
                  <Badge variant="primary">Website Form</Badge>
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Elena Vance · Northstar Logistics
                </p>
                <p className="mt-1 text-xs text-muted">
                  AI Lead Automation · Budget: $15k–$35k · 1-month timeline
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">AI Qualification</span>
                  <Badge variant="success">Score 91 / 100 · Hot</Badge>
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Recommended Next Action
                </p>
                <p className="mt-1 text-xs text-muted">
                  High service &amp; budget fit. Send discovery call invite within 2 hours.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">Follow-Up Draft</span>
                  <Badge variant="warning">Human Approval</Badge>
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Tailored AI Lead Automation plan
                </p>
                <p className="mt-1 text-xs text-muted">
                  Drafted for rep review · Moves to Meeting Scheduled upon booking.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Product Demonstration */}
      <section id="product" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="mb-8 max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                <SplitText text="From Raw Inquiry to Qualified Pipeline in Seconds" />
              </h2>
              <p className="mt-2 text-sm text-muted sm:text-base">
                Step through how LeadPilot AI captures, qualifies, routes, and prepares
                human-approved outreach using structured automation.
              </p>
            </div>
            <InteractiveDemo />
          </ScrollReveal>
        </div>
      </section>

      {/* Capabilities */}
      <section id="features" className="border-t border-border bg-surface/50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <SplitText text="Built for Real Sales Operations" />
            </h2>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Every module is backed by PostgreSQL persistence, server-side authorization, and
              auditable activity logs.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <SpotlightCard key={cap.title}>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-foreground">{cap.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{cap.description}</p>
                </SpotlightCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Integrations & Industries */}
      <section id="integrations" className="border-t border-border py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Connected to Your Stack
              </h2>
              <p className="mt-2 text-sm text-muted">
                Connect Google Gemini, n8n webhooks, and Resend with your own credentials for live
                production use (simulated in demo mode). Google Calendar, Google Sheets, and HubSpot
                are available as custom client implementation modules.
              </p>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { name: "Google Gemini", status: "Optional · Demo Simulated" },
                  { name: "n8n Webhooks", status: "Implemented · Config Required" },
                  { name: "Resend Email", status: "Implemented · Demo Simulated" },
                  { name: "Google Calendar", status: "Not Implemented (Custom Setup)" },
                  { name: "Google Sheets", status: "Not Implemented (Custom Setup)" },
                  { name: "HubSpot / Slack", status: "Not Implemented (Custom Setup)" },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
                      {item.name}
                    </span>
                    <span className="text-[11px] text-muted">{item.status}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Designed for High-Touch B2B Teams
              </h2>
              <p className="mt-2 text-sm text-muted">
                Tailor scoring weights, services, and follow-up cadence for your business model or
                client implementation.
              </p>
              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {INDUSTRIES.map((ind) => (
                  <div
                    key={ind}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs font-medium text-foreground"
                  >
                    <Check className="h-3.5 w-3.5 shrink-0 text-success" />
                    {ind}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-border bg-surface/50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Implementation &amp; Licensing Options
            </h2>
            <p className="mt-2 text-sm text-muted">
              Inquiry-based custom implementation and white-label packages. External hosting and
              API usage are billed directly by your chosen providers.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {[
              {
                name: "Starter",
                badge: "Single Workspace",
                price: "Custom Inquiry",
                desc: "For freelancers and small service teams launching structured lead capture.",
                items: [
                  "Embeddable lead form & webhook intake",
                  "AI lead qualification & scoring weights",
                  "Visual Kanban pipeline & CRM table",
                  "Draft-first follow-up generator",
                ],
              },
              {
                name: "Professional",
                badge: "Most Popular",
                price: "Custom Inquiry",
                highlighted: true,
                desc: "For growing B2B sales teams automating follow-up sequences and reporting.",
                items: [
                  "Everything in Starter",
                  "Multi-step follow-up sequences & scheduler",
                  "n8n, Google Calendar & Resend setup",
                  "AI Sales Assistant & analytics exports",
                ],
              },
              {
                name: "Agency",
                badge: "White-Label",
                price: "Custom Inquiry",
                desc: "For agencies deploying multi-tenant or white-labeled client portals.",
                items: [
                  "Everything in Professional",
                  "Multi-organization RBAC & branding",
                  "Custom domain & deployment setup",
                  "Dedicated onboarding & n8n blueprints",
                ],
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col justify-between rounded-2xl border p-6 bg-surface ${
                  tier.highlighted ? "border-primary ring-1 ring-primary/30" : "border-border"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-foreground">{tier.name}</h3>
                    <Badge variant={tier.highlighted ? "primary" : "neutral"}>
                      {tier.badge}
                    </Badge>
                  </div>
                  <div className="mt-4 text-2xl font-bold text-foreground">{tier.price}</div>
                  <p className="mt-2 text-xs text-muted">{tier.desc}</p>
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {tier.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-foreground">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                        <span className="text-xs sm:text-sm">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-6">
                  <Link href="/forms/apex-digital-demo">
                    <Button
                      variant={tier.highlighted ? "primary" : "outline"}
                      className="w-full"
                    >
                      Request Implementation Scope
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-border bg-surface overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-foreground hover:bg-elevated/60 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border px-5 py-3.5 text-sm leading-relaxed text-muted">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-surface py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandLogo href="/" />
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <Shield className="h-3.5 w-3.5 text-primary" />
              Server-enforced multi-tenant isolation &amp; human-approved automation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-muted">
            <a href="#product" className="hover:text-foreground">Product</a>
            <Link href="/docs" className="hover:text-foreground">Documentation</Link>
            <Link href="/forms/apex-digital-demo" className="hover:text-foreground">Contact</Link>
            <Link href="/docs#security" className="hover:text-foreground">Privacy &amp; Security</Link>
            <Link href="/login" className="hover:text-foreground">Login</Link>
            <span>© 2026 LeadPilot AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
