"use client";

import * as React from "react";
import { Pause, Play, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface Sequence {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  stopConditions: string[];
  steps: Array<{ id: string; stepOrder: number; delayDays: number; conditionType: string }>;
  enrollments: Array<{
    id: string;
    leadFirstName: string;
    leadLastName: string;
    leadCompany: string | null;
    currentStep: number;
    status: string;
    stopReason: string | null;
  }>;
}

export default function SequencesPage() {
  const { toast } = useToast();
  const [sequences, setSequences] = React.useState<Sequence[]>([]);
  const [open, setOpen] = React.useState(false);
  const [runningJobs, setRunningJobs] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");

  const load = React.useCallback(async () => {
    const res = await fetch("/api/sequences");
    const json = await res.json();
    if (json.ok) setSequences(json.data.sequences);
  }, []);

  React.useEffect(() => {
    fetch("/api/sequences")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) setSequences(json.data.sequences);
      });
  }, []);

  async function toggleSequence(id: string, isActive: boolean) {
    const res = await fetch("/api/sequences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", sequenceId: id, isActive: !isActive }),
    });
    if (res.ok) {
      toast({ title: isActive ? "Sequence paused" : "Sequence activated" });
      load();
    }
  }

  async function handleRunDueJobs() {
    setRunningJobs(true);
    try {
      const res = await fetch("/api/cron/process-jobs", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        toast({ title: `Processed ${json.data.processed} due job(s)` });
        load();
      }
    } finally {
      setRunningJobs(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/sequences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        steps: [
          {
            delayDays: 0,
            subjectOverride: "Initial response regarding your inquiry",
            bodyOverride: "Hi, thanks for reaching out! Let's connect this week.",
          },
          {
            delayDays: 3,
            subjectOverride: "Quick follow-up",
            bodyOverride: "Checking in to see if you had any questions.",
          },
        ],
      }),
    });
    if (res.ok) {
      toast({ title: "Follow-up sequence created" });
      setOpen(false);
      setName("");
      setDescription("");
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Follow-up Sequences</h1>
          <p className="text-xs text-muted">
            Database-backed multi-step outreach with automatic stop conditions (reply, opt-out, won/lost, meeting booked).
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleRunDueJobs} disabled={runningJobs}>
            <RefreshCw className="h-3.5 w-3.5" />
            {runningJobs ? "Running..." : "Process Due Jobs"}
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> New Sequence
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {sequences.map((seq) => (
          <Card key={seq.id}>
            <CardHeader
              title={seq.name}
              description={seq.description || "Automated draft-first sequence"}
              action={
                <div className="flex items-center gap-2">
                  <Badge variant={seq.isActive ? "success" : "neutral"}>
                    {seq.isActive ? "Active" : "Paused"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleSequence(seq.id, seq.isActive)}
                  >
                    {seq.isActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {seq.isActive ? "Pause" : "Resume"}
                  </Button>
                </div>
              }
            />
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {seq.steps.map((st) => (
                  <div
                    key={st.id}
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  >
                    <strong>Step {st.stepOrder}</strong> · Day {st.delayDays} ({st.conditionType.replaceAll("_", " ")})
                  </div>
                ))}
              </div>

              {seq.enrollments.length > 0 && (
                <div className="border-t border-border pt-3">
                  <div className="text-xs font-semibold text-muted mb-2">
                    Enrolled Leads ({seq.enrollments.length})
                  </div>
                  <div className="space-y-1.5">
                    {seq.enrollments.map((e) => (
                      <div
                        key={e.id}
                        className="flex items-center justify-between rounded-lg bg-background px-3 py-2 text-xs"
                      >
                        <span>
                          {e.leadFirstName} {e.leadLastName} ({e.leadCompany || "Individual"})
                        </span>
                        <span className="text-muted">
                          Step {e.currentStep} · {e.status}
                          {e.stopReason ? ` (${e.stopReason})` : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Follow-up Sequence">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            placeholder="Sequence name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Textarea
            rows={3}
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Create Sequence</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
