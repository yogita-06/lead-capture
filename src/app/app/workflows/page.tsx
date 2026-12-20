"use client";

import * as React from "react";
import { Play, Plus, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatRelativeDate } from "@/lib/utils";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  conditions: Array<{ field: string; operator: string; value: string | number }>;
  actions: Array<{ type: string; config: Record<string, unknown> }>;
  isActive: boolean;
}

interface ExecutionLog {
  id: string;
  workflowId: string;
  status: string;
  errorMessage: string | null;
  executedAt: string;
}

export default function WorkflowsPage() {
  const { toast } = useToast();
  const [workflows, setWorkflows] = React.useState<Workflow[]>([]);
  const [logs, setLogs] = React.useState<ExecutionLog[]>([]);
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [triggerType, setTriggerType] = React.useState("qualification_completed");
  const [minScore, setMinScore] = React.useState("75");
  const [actionType, setActionType] = React.useState("create_task");

  const load = React.useCallback(async () => {
    const res = await fetch("/api/workflows");
    const json = await res.json();
    if (json.ok) {
      setWorkflows(json.data.workflows);
      setLogs(json.data.logs);
    }
  }, []);

  React.useEffect(() => {
    fetch("/api/workflows")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) {
          setWorkflows(json.data.workflows);
          setLogs(json.data.logs);
        }
      });
  }, []);

  async function handleToggle(wf: Workflow) {
    const res = await fetch("/api/workflows", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflowId: wf.id, isActive: !wf.isActive }),
    });
    if (res.ok) {
      toast({ title: wf.isActive ? "Workflow disabled" : "Workflow enabled" });
      load();
    }
  }

  async function handleTestRun(wf: Workflow) {
    const res = await fetch("/api/workflows", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflowId: wf.id, testRun: true }),
    });
    if (res.ok) {
      toast({ title: "Workflow test executed", description: "Check execution logs below." });
      load();
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        triggerType,
        conditions: [{ field: "qualificationScore", operator: "gte", value: Number(minScore) }],
        actions: [{ type: actionType, config: { title: `${name} action` } }],
      }),
    });
    if (res.ok) {
      toast({ title: "Workflow created" });
      setOpen(false);
      setName("");
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Workflow Automation</h1>
          <p className="text-xs text-muted">
            Business-specific triggers, conditions, and actions with n8n webhook forwarding.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New Workflow
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {workflows.map((wf) => (
          <Card key={wf.id}>
            <CardHeader
              title={wf.name}
              description={wf.description || `Trigger: ${wf.triggerType.replaceAll("_", " ")}`}
              action={
                <Badge variant={wf.isActive ? "success" : "neutral"}>
                  {wf.isActive ? "Active" : "Disabled"}
                </Badge>
              }
            />
            <CardContent className="space-y-3 text-xs">
              <div>
                <span className="text-muted">Trigger:</span>{" "}
                <strong>{wf.triggerType}</strong>
              </div>
              <div>
                <span className="text-muted">Actions:</span>{" "}
                {wf.actions.map((a) => a.type).join(", ")}
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => handleToggle(wf)}>
                  <Power className="h-3.5 w-3.5" />
                  {wf.isActive ? "Disable" : "Enable"}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => handleTestRun(wf)}>
                  <Play className="h-3.5 w-3.5" /> Test Run
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader title="Recent Execution Logs" />
        <CardContent className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <Badge variant={log.status === "failed" ? "danger" : "success"}>
                  {log.status}
                </Badge>
                <span className="text-muted">{log.errorMessage || "Executed cleanly"}</span>
              </div>
              <span className="text-muted">{formatRelativeDate(log.executedAt)}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Automation Workflow">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            placeholder="Workflow name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Select value={triggerType} onChange={(e) => setTriggerType(e.target.value)}>
            <option value="lead_captured">New lead captured</option>
            <option value="qualification_completed">Lead qualification completed</option>
            <option value="stage_changed">Lead stage changed</option>
          </Select>
          <Input
            type="number"
            min={0}
            max={100}
            value={minScore}
            onChange={(e) => setMinScore(e.target.value)}
            placeholder="Minimum qualification score"
          />
          <Select value={actionType} onChange={(e) => setActionType(e.target.value)}>
            <option value="create_task">Create task</option>
            <option value="generate_follow_up_draft">Generate follow-up draft</option>
            <option value="create_notification">Create internal notification</option>
            <option value="trigger_n8n_webhook">Trigger n8n webhook</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Save Workflow</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
