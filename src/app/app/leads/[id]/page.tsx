"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Mail,
  Plus,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ClickSpark } from "@/components/reactbits";
import { useToast } from "@/components/ui/toast";
import { cn, formatCurrency, formatRelativeDate } from "@/lib/utils";

interface LeadDetailResponse {
  lead: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    company: string | null;
    website: string | null;
    jobTitle: string | null;
    serviceInterested: string | null;
    budgetRange: string | null;
    estimatedValue: number;
    timeline: string | null;
    message: string | null;
    sourceName: string;
    qualificationScore: number;
    classification: string;
    status: string;
    stageId: string | null;
    createdAt: string;
  };
  latestQualification: {
    score: number;
    classification: string;
    requirementSummary: string;
    buyingSignals: string[];
    missingInformation: string[];
    recommendedNextAction: string;
    confidence: number;
    providerUsed: string;
    scoreBreakdown: {
      serviceSuitability: number;
      purchaseIntent: number;
      budgetSuitability: number;
      urgency: number;
      contactCompleteness: number;
      explanation: string;
    };
  } | null;
  notes: Array<{ id: string; content: string; createdAt: string }>;
  activities: Array<{ id: string; type: string; title: string; description: string | null; createdAt: string }>;
  tasks: Array<{ id: string; title: string; completed: boolean; dueAt: string | null }>;
  drafts: Array<{
    id: string;
    subject: string;
    body: string;
    tone: string;
    status: string;
    deliveryMode: string;
    createdAt: string;
  }>;
  stages: Array<{ id: string; name: string; color: string; isWon: boolean; isLost: boolean }>;
}

const TABS = ["Overview", "Activity", "Communications", "Notes", "Tasks", "AI Insights"] as const;

export default function LeadDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted">Loading lead workspace...</div>
      }
    >
      <LeadDetailContent />
    </React.Suspense>
  );
}

function LeadDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const id = params.id;

  const [data, setData] = React.useState<LeadDetailResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<(typeof TABS)[number]>("Overview");
  const [noteText, setNoteText] = React.useState("");
  const [taskTitle, setTaskTitle] = React.useState("");
  const [qualifying, setQualifying] = React.useState(false);
  const [generatingDraft, setGeneratingDraft] = React.useState(false);
  const [draftType, setDraftType] = React.useState("initial_response");
  const [draftTone, setDraftTone] = React.useState("consultative");
  const [editingDraft, setEditingDraft] = React.useState<{
    id: string;
    subject: string;
    body: string;
  } | null>(null);
  const [manualScore, setManualScore] = React.useState("");
  const [manualReason, setManualReason] = React.useState("");

  const loadDetail = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/leads/${id}`);
      const json = await res.json();
      if (json.ok) {
        setData(json.data);
        setManualScore(String(json.data.lead.qualificationScore));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleStageChange(stageId: string) {
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stageId }),
    });
    if (res.ok) {
      toast({ title: "Pipeline stage updated" });
      loadDetail();
    }
  }

  async function handleRequalify() {
    setQualifying(true);
    try {
      const res = await fetch(`/api/leads/${id}/qualify`, { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        toast({
          title: "AI Qualification Complete",
          description: `Score: ${json.data.lead.qualificationScore}/100 (${json.data.qualification.providerUsed})`,
        });
        loadDetail();
      }
    } finally {
      setQualifying(false);
    }
  }

  async function handleGenerateDraft() {
    setGeneratingDraft(true);
    try {
      const res = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: id, draftType, tone: draftTone, length: "medium" }),
      });
      const json = await res.json();
      if (res.ok) {
        toast({
          title: "Follow-up draft generated",
          description: "Review, edit, and approve before sending.",
        });
        setActiveTab("Communications");
        setEditingDraft({
          id: json.data.draft.id,
          subject: json.data.draft.subject,
          body: json.data.draft.body,
        });
        loadDetail();
      }
    } finally {
      setGeneratingDraft(false);
    }
  }

  async function handleDraftAction(
    draftId: string,
    action: "save" | "approve" | "schedule" | "cancel",
    subject?: string,
    body?: string
  ) {
    const res = await fetch(`/api/drafts/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, subject, body }),
    });
    if (res.ok) {
      toast({ title: `Draft ${action === "save" ? "saved" : `${action}d`}` });
      setEditingDraft(null);
      loadDetail();
    }
  }

  async function handleSendDraft(draftId: string) {
    const res = await fetch(`/api/drafts/${draftId}`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      toast({
        title: "Cannot send",
        description: json.error?.message || "Approval required",
        type: "error",
      });
      return;
    }
    toast({
      title:
        json.data.mode === "simulated"
          ? "Follow-up simulated (Demo Mode)"
          : "Follow-up sent via Resend",
    });
    loadDetail();
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    const res = await fetch(`/api/leads/${id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: noteText }),
    });
    if (res.ok) {
      setNoteText("");
      toast({ title: "Note added" });
      loadDetail();
    }
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const res = await fetch(`/api/leads/${id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: taskTitle }),
    });
    if (res.ok) {
      setTaskTitle("");
      toast({ title: "Task created" });
      loadDetail();
    }
  }

  async function handleToggleTask(taskId: string, completed: boolean) {
    await fetch(`/api/leads/${id}/tasks`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, completed }),
    });
    loadDetail();
  }

  async function handleManualScoreOverride(e: React.FormEvent) {
    e.preventDefault();
    const score = Number(manualScore);
    if (Number.isNaN(score) || score < 0 || score > 100) return;
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ manualScore: score, manualScoreReason: manualReason }),
    });
    if (res.ok) {
      toast({ title: "Qualification score updated" });
      setManualReason("");
      loadDetail();
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-muted">Loading lead workspace...</div>;
  }

  if (!data) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-danger">Lead not found.</p>
        <Button variant="outline" className="mt-4" onClick={() => router.push("/app/leads")}>
          Back to Leads
        </Button>
      </div>
    );
  }

  const { lead, latestQualification, stages } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/app/leads"
            className="rounded-lg border border-border bg-surface p-2 text-muted hover:text-foreground"
            aria-label="Back to leads"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-foreground">
                {lead.firstName} {lead.lastName}
              </h1>
              <Badge variant={lead.qualificationScore >= 75 ? "success" : "primary"}>
                {lead.qualificationScore}/100 · {lead.classification.toUpperCase()}
              </Badge>
              <Badge variant={lead.status === "won" ? "success" : lead.status === "lost" ? "danger" : "neutral"}>
                {lead.status.toUpperCase()}
              </Badge>
            </div>
            <p className="text-xs text-muted mt-0.5">
              {lead.company || "Individual"} · {lead.email} · Est.{" "}
              <span className="font-semibold text-foreground">{formatCurrency(lead.estimatedValue)}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Pipeline stage"
            value={lead.stageId || ""}
            onChange={(e) => handleStageChange(e.target.value)}
            className="w-44"
          >
            {stages.map((st) => (
              <option key={st.id} value={st.id}>
                Stage: {st.name}
              </option>
            ))}
          </Select>
          <Button variant="outline" size="sm" onClick={handleRequalify} disabled={qualifying}>
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            {qualifying ? "Qualifying..." : "Re-run AI Qualify"}
          </Button>
          <Button size="sm" onClick={handleGenerateDraft} disabled={generatingDraft}>
            <Mail className="h-3.5 w-3.5" />
            {generatingDraft ? "Drafting..." : "Generate Follow-up"}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-border">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer",
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:text-foreground"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Overview" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Lead Requirement & Contact Details" />
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><span className="text-xs text-muted block">Email</span>{lead.email}</div>
                <div><span className="text-xs text-muted block">Phone</span>{lead.phone || "—"}</div>
                <div><span className="text-xs text-muted block">Service Interested</span>{lead.serviceInterested || "—"}</div>
                <div><span className="text-xs text-muted block">Budget &amp; Timeline</span>{lead.budgetRange || "—"} · {lead.timeline || "—"}</div>
                <div><span className="text-xs text-muted block">Source</span>{lead.sourceName}</div>
                <div><span className="text-xs text-muted block">Captured</span>{formatRelativeDate(lead.createdAt)}</div>
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="text-xs font-semibold text-muted mb-1">Original Message</div>
                <p className="text-sm text-foreground whitespace-pre-wrap">{lead.message || "No message provided."}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Recommended Next Action" />
            <CardContent className="space-y-4 text-sm">
              <p className="text-foreground">
                {latestQualification?.recommendedNextAction || "Review lead details and send an initial response draft."}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={async () => {
                    await fetch(`/api/leads/${id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ status: "won" }),
                    });
                    toast({ title: "Marked Won" });
                    loadDetail();
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  Mark Won
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={async () => {
                    await fetch(`/api/leads/${id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ status: "lost" }),
                    });
                    toast({ title: "Marked Lost" });
                    loadDetail();
                  }}
                >
                  <XCircle className="h-3.5 w-3.5 text-danger" />
                  Mark Lost
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "Communications" && (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="AI Follow-up Generator"
              description="Draft-first workflow: generate, edit, approve, and send."
            />
            <CardContent className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Message Type</label>
                <Select value={draftType} onChange={(e) => setDraftType(e.target.value)} className="w-48">
                  <option value="initial_response">Initial Response</option>
                  <option value="follow_up">Follow-up</option>
                  <option value="proposal_reminder">Proposal Reminder</option>
                  <option value="meeting_reminder">Meeting Reminder</option>
                  <option value="re_engagement">Re-engagement</option>
                  <option value="final_follow_up">Final Follow-up</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tone</label>
                <Select value={draftTone} onChange={(e) => setDraftTone(e.target.value)} className="w-40">
                  <option value="consultative">Consultative</option>
                  <option value="executive">Executive</option>
                  <option value="friendly">Friendly</option>
                  <option value="concise">Concise</option>
                </Select>
              </div>
              <Button onClick={handleGenerateDraft} disabled={generatingDraft}>
                <Sparkles className="h-4 w-4" />
                {generatingDraft ? "Generating..." : "Generate Draft"}
              </Button>
            </CardContent>
          </Card>

          {data.drafts.map((d) => {
            const isEditing = editingDraft?.id === d.id;
            return (
              <Card key={d.id}>
                <CardHeader
                  title={d.subject}
                  description={`Created ${formatRelativeDate(d.createdAt)} · Tone: ${d.tone} · Delivery: ${d.deliveryMode}`}
                  action={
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
                  }
                />
                <CardContent className="space-y-4">
                  {isEditing ? (
                    <div className="space-y-3">
                      <Input
                        value={editingDraft.subject}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, subject: e.target.value })
                        }
                      />
                      <Textarea
                        rows={6}
                        value={editingDraft.body}
                        onChange={(e) =>
                          setEditingDraft({ ...editingDraft, body: e.target.value })
                        }
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() =>
                            handleDraftAction(
                              d.id,
                              "save",
                              editingDraft.subject,
                              editingDraft.body
                            )
                          }
                        >
                          Save Edits
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingDraft(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <pre className="whitespace-pre-wrap font-sans text-sm text-foreground">
                        {d.body}
                      </pre>
                      {d.status !== "sent" && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setEditingDraft({ id: d.id, subject: d.subject, body: d.body })
                            }
                          >
                            Edit Draft
                          </Button>
                          {d.status === "draft" && (
                            <ClickSpark>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleDraftAction(d.id, "approve")}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve Draft
                              </Button>
                            </ClickSpark>
                          )}
                          {(d.status === "approved" || d.status === "scheduled") && (
                            <ClickSpark>
                              <Button size="sm" onClick={() => handleSendDraft(d.id)}>
                                <Send className="h-3.5 w-3.5" />
                                Send Authorized Message
                              </Button>
                            </ClickSpark>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === "Activity" && (
        <Card>
          <CardHeader title="Structured Activity & Audit Timeline" />
          <CardContent className="space-y-3">
            {data.activities.map((a) => (
              <div key={a.id} className="rounded-lg border border-border bg-background p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{a.title}</span>
                  <span className="text-xs text-muted">{formatRelativeDate(a.createdAt)}</span>
                </div>
                {a.description && <p className="mt-1 text-xs text-muted">{a.description}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === "Notes" && (
        <Card>
          <CardHeader title="Internal Notes" />
          <CardContent className="space-y-4">
            <form onSubmit={handleAddNote} className="flex gap-2">
              <Input
                placeholder="Add a note about this lead..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" /> Add Note
              </Button>
            </form>
            <div className="space-y-2.5">
              {data.notes.map((n) => (
                <div key={n.id} className="rounded-lg border border-border bg-background p-3 text-sm">
                  <p className="text-foreground">{n.content}</p>
                  <span className="mt-1 block text-xs text-muted">
                    {formatRelativeDate(n.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "Tasks" && (
        <Card>
          <CardHeader title="Follow-up Tasks" />
          <CardContent className="space-y-4">
            <form onSubmit={handleAddTask} className="flex gap-2">
              <Input
                placeholder="Create a task..."
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
              />
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" /> Add Task
              </Button>
            </form>
            <div className="space-y-2">
              {data.tasks.map((t) => (
                <label
                  key={t.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-background p-3 text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={t.completed}
                    onChange={(e) => handleToggleTask(t.id, e.target.checked)}
                  />
                  <span className={t.completed ? "line-through text-muted" : "text-foreground"}>
                    {t.title}
                  </span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "AI Insights" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Score Breakdown"
              description={
                latestQualification
                  ? `Provider: ${latestQualification.providerUsed} · Confidence: ${latestQualification.confidence}%`
                  : "Run AI Qualification to generate detailed breakdown"
              }
            />
            <CardContent className="space-y-3 text-sm">
              {latestQualification ? (
                <>
                  <p className="text-muted">{latestQualification.scoreBreakdown.explanation}</p>
                  <div className="space-y-2 pt-2">
                    {[
                      ["Service Suitability", latestQualification.scoreBreakdown.serviceSuitability],
                      ["Purchase Intent", latestQualification.scoreBreakdown.purchaseIntent],
                      ["Budget Suitability", latestQualification.scoreBreakdown.budgetSuitability],
                      ["Urgency", latestQualification.scoreBreakdown.urgency],
                      ["Contact Completeness", latestQualification.scoreBreakdown.contactCompleteness],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="flex items-center justify-between text-xs">
                        <span>{label}</span>
                        <span className="font-semibold tabular-nums">{val} pts</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted">No qualification record yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Manual Score Override" description="Adjust score with audit reason" />
            <CardContent>
              <form onSubmit={handleManualScoreOverride} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Score (0–100)</label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={manualScore}
                    onChange={(e) => setManualScore(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Reason for Adjustment</label>
                  <Input
                    value={manualReason}
                    onChange={(e) => setManualReason(e.target.value)}
                    placeholder="e.g., Confirmed budget on discovery call"
                  />
                </div>
                <Button type="submit" size="sm">Save Score Override</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
