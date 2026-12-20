import Link from "next/link";
import { BrandLogo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-8">
        <BrandLogo href="/" />
        <div className="flex items-center gap-3">
          <Link href="/login">
            <Button variant="ghost" size="sm">Login</Button>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 space-y-10">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">LeadPilot AI Documentation</h1>
          <p className="mt-2 text-sm text-muted">
            Architecture, webhook ingestion contract, AI qualification, and security overview.
          </p>
        </div>

        <section className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold">1. Webhook Lead Ingestion API</h2>
          <p className="text-sm text-muted">
            Send inbound leads from n8n, Zapier, or custom forms to{" "}
            <code className="rounded bg-elevated px-1.5 py-0.5 text-xs">POST /api/webhooks/leads</code>.
            Include <code className="rounded bg-elevated px-1.5 py-0.5 text-xs">x-webhook-secret</code>{" "}
            when <code className="rounded bg-elevated px-1.5 py-0.5 text-xs">N8N_WEBHOOK_SECRET</code> is set,
            and <code className="rounded bg-elevated px-1.5 py-0.5 text-xs">x-idempotency-key</code> for replay protection.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-border bg-background p-4 text-xs font-mono">
{`{
  "organizationSlug": "apex-digital-demo",
  "name": "Sarah Chen",
  "email": "sarah.chen@example.com",
  "company": "TechCorp Solutions",
  "service": "AI Lead Automation",
  "budget": "$8,000 - $15,000",
  "timeline": "Within 1 month",
  "use_case": "Automate lead scoring and follow-up drafts."
}`}
          </pre>
        </section>

        <section id="security" className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold">2. Security &amp; Tenant Isolation</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted">
            <li>Every database query is scoped to the authenticated user&apos;s active <code className="text-xs">organizationId</code>.</li>
            <li>Server-side RBAC enforces Owner, Administrator, Sales Representative, and Viewer permissions.</li>
            <li>Lead submissions are wrapped in untrusted-data delimiters to defend against prompt injection.</li>
            <li>Demo mode isolates sample data and simulates external email/webhook/calendar operations.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
