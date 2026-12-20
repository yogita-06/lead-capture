"use client";

import * as React from "react";
import Link from "next/link";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils";

interface Stage {
  id: string;
  name: string;
  color: string;
  position: number;
}

interface PipelineLead {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
  stageId: string | null;
  qualificationScore: number;
  classification: string;
  estimatedValue: number;
  nextFollowUpAt: string | null;
}

function DraggableLeadCard({
  lead,
  stages,
  onMove,
}: {
  lead: PipelineLead;
  stages: Stage[];
  onMove: (leadId: string, toStageId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.65 : 1,
  };

  const [nowMs] = React.useState(() => Date.now());
  const isOverdue =
    lead.nextFollowUpAt && new Date(lead.nextFollowUpAt).getTime() < nowMs;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-xl border border-border bg-surface p-3.5 shadow-xs space-y-2.5"
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing space-y-1"
      >
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/app/leads/${lead.id}`}
            className="text-sm font-semibold text-foreground hover:text-primary"
          >
            {lead.firstName} {lead.lastName}
          </Link>
          <Badge variant={lead.qualificationScore >= 75 ? "success" : "primary"}>
            {lead.qualificationScore}
          </Badge>
        </div>
        <div className="text-xs text-muted truncate">{lead.company || "Individual"}</div>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold tabular-nums text-foreground">
          {formatCurrency(lead.estimatedValue)}
        </span>
        {isOverdue && (
          <span className="inline-flex items-center gap-1 text-[11px] text-warning font-medium">
            <Clock className="h-3 w-3" /> Follow-up due
          </span>
        )}
      </div>

      {/* Keyboard-accessible stage move */}
      <Select
        aria-label={`Move ${lead.firstName} ${lead.lastName} to stage`}
        value={lead.stageId || ""}
        onChange={(e) => onMove(lead.id, e.target.value)}
        className="h-8 text-xs"
      >
        {stages.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function StageColumn({
  stage,
  leads,
  allStages,
  onMove,
}: {
  stage: Stage;
  leads: PipelineLead[];
  allStages: Stage[];
  onMove: (leadId: string, toStageId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const totalValue = leads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);

  return (
    <div
      ref={setNodeRef}
      className={`flex w-72 shrink-0 flex-col rounded-xl border p-3 transition-colors ${
        isOver ? "border-primary bg-primary/5" : "border-border bg-elevated/40"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: stage.color }}
          />
          <h2 className="truncate text-xs font-semibold uppercase tracking-wide text-foreground">
            {stage.name}
          </h2>
          <Badge variant="neutral">{leads.length}</Badge>
        </div>
        <span className="text-xs font-semibold tabular-nums text-muted">
          {formatCurrency(totalValue)}
        </span>
      </div>

      <div className="flex-1 space-y-2.5 min-h-[140px]">
        {leads.map((l) => (
          <DraggableLeadCard key={l.id} lead={l} stages={allStages} onMove={onMove} />
        ))}
      </div>
    </div>
  );
}

export default function PipelinePage() {
  const { toast } = useToast();
  const [stages, setStages] = React.useState<Stage[]>([]);
  const [leads, setLeads] = React.useState<PipelineLead[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [addStageOpen, setAddStageOpen] = React.useState(false);
  const [newStageName, setNewStageName] = React.useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const loadPipeline = React.useCallback(async () => {
    try {
      const res = await fetch("/api/pipeline");
      const json = await res.json();
      if (json.ok) {
        setStages(json.data.stages);
        setLeads(json.data.leads);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadPipeline();
  }, [loadPipeline]);

  async function moveLead(leadId: string, toStageId: string) {
    const previous = leads;
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, stageId: toStageId } : l))
    );
    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, toStageId }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Stage updated" });
    } catch {
      setLeads(previous);
      toast({ title: "Could not move lead; reverted", type: "error" });
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const leadId = String(active.id);
    const toStageId = String(over.id);
    const current = leads.find((l) => l.id === leadId);
    if (current && current.stageId !== toStageId) {
      moveLead(leadId, toStageId);
    }
  }

  async function handleCreateStage(e: React.FormEvent) {
    e.preventDefault();
    if (!newStageName.trim()) return;
    const res = await fetch("/api/pipeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newStageName.trim(), color: "#6366F1" }),
    });
    if (res.ok) {
      setNewStageName("");
      setAddStageOpen(false);
      toast({ title: "Pipeline stage added" });
      loadPipeline();
    }
  }

  const filteredLeads = leads.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      l.firstName.toLowerCase().includes(q) ||
      l.lastName.toLowerCase().includes(q) ||
      (l.company || "").toLowerCase().includes(q)
    );
  });

  if (loading) {
    return <div className="p-8 text-center text-sm text-muted">Loading sales pipeline...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Sales Pipeline</h1>
          <p className="text-xs text-muted">
            Drag and drop cards or use the stage selector for keyboard-accessible updates.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Input
            placeholder="Filter pipeline..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-48"
          />
          <Button variant="outline" size="sm" onClick={() => setAddStageOpen(true)}>
            <Plus className="h-4 w-4" /> Add Stage
          </Button>
        </div>
      </div>

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((st) => (
            <StageColumn
              key={st.id}
              stage={st}
              allStages={stages}
              leads={filteredLeads.filter((l) => l.stageId === st.id)}
              onMove={moveLead}
            />
          ))}
        </div>
      </DndContext>

      <Modal open={addStageOpen} onClose={() => setAddStageOpen(false)} title="Add Pipeline Stage">
        <form onSubmit={handleCreateStage} className="space-y-4">
          <Input
            placeholder="Stage name (e.g., Security Review)"
            value={newStageName}
            onChange={(e) => setNewStageName(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddStageOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Stage</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
