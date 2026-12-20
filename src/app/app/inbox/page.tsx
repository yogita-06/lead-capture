"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn, formatRelativeDate } from "@/lib/utils";

interface DraftItem {
  id: string;
  leadId: string;
  subject: string;
  body: string;
  tone: string;
  status: string;
  deliveryMode: string;
  createdAt: string;
  leadFirstName: string;
  leadLastName: string;
  leadEmail: string;
  leadCompany: string | null;
}

const FILTERS = ["all", "draft", "approved", "scheduled", "sent", "failed"] as const;

export default function InboxPage() {
  const { toast } = useToast();
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]>("all");
  const [drafts, setDrafts] = React.useState<DraftItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const loadDrafts = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/drafts?status=${filter}`);
      const json = await res.json();
      if (json.ok) setDrafts(json.data.drafts);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  React.useEffect(() => {
    fetch(`/api/drafts?status=${filter}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) setDrafts(json.data.drafts);
      })
      .finally(() => setLoading(false));
  }, [filter]);

  async function approveDraft(id: string) {
    const res = await fetch(`/api/drafts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    });
    if (res.ok) {
      toast({ title: "Draft approved" });
      loadDrafts();
    }
  }

  async function sendDraft(id: string) {
    const res = await fetch(`/api/drafts/${id}`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: json.error?.message || "Cannot send", type: "error" });
      return;
    }
    toast({
      title: json.data.mode === "simulated" ? "Simulated send complete" : "Email sent via Resend",
    });
    loadDrafts();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Follow-up Inbox &amp; Approval Queue
        </h1>
        <p className="text-xs text-muted">
          Review AI-generated drafts, approve outreach, and track delivery status.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium capitalize cursor-pointer",
              filter === f
                ? "bg-primary text-white"
                : "bg-surface border border-border text-muted hover:text-foreground"
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-muted">Loading messages...</div>
      ) : drafts.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted">
            No messages in &ldquo;{filter}&rdquo; status.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {drafts.map((d) => (
            <Card key={d.id}>
              <CardHeader
                title={d.subject}
                description={`To: ${d.leadFirstName} ${d.leadLastName} (${d.leadEmail}) · ${formatRelativeDate(d.createdAt)}`}
                action={
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        d.status === "sent"
                          ? "success"
                          : d.status === "approved"
                          ? "primary"
                          : "warning"
                      }
                    >
                      {d.status.toUpperCase()}
                    </Badge>
                    <Link href={`/app/leads/${d.leadId}`}>
                      <Button variant="ghost" size="sm">Open Lead</Button>
                    </Link>
                  </div>
                }
              />
              <CardContent className="space-y-3">
                <pre className="whitespace-pre-wrap font-sans text-sm text-foreground">
                  {d.body}
                </pre>
                {d.status !== "sent" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {d.status === "draft" && (
                      <Button size="sm" variant="secondary" onClick={() => approveDraft(d.id)}>
                        <Check className="h-3.5 w-3.5" /> Approve
                      </Button>
                    )}
                    {(d.status === "approved" || d.status === "scheduled") && (
                      <Button size="sm" onClick={() => sendDraft(d.id)}>
                        <Send className="h-3.5 w-3.5" /> Send Authorized
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
