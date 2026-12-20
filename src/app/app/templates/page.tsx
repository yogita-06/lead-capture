"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface Template {
  id: string;
  name: string;
  category: string;
  subject: string;
  body: string;
}

const SAMPLE_VARS: Record<string, string> = {
  "{{first_name}}": "Elena",
  "{{company}}": "Northstar Logistics",
  "{{service}}": "AI Lead Automation",
  "{{meeting_date}}": "Thursday at 2:00 PM EST",
  "{{sender_name}}": "Jordan Mercer",
};

function renderPreview(text: string): string {
  let out = text;
  for (const [k, v] of Object.entries(SAMPLE_VARS)) {
    out = out.replaceAll(k, v);
  }
  return out;
}

export default function TemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = React.useState<Template[]>([]);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    category: "follow_up",
    subject: "",
    body: "",
  });

  const load = React.useCallback(async () => {
    const res = await fetch("/api/templates");
    const json = await res.json();
    if (json.ok) setTemplates(json.data.templates);
  }, []);

  React.useEffect(() => {
    fetch("/api/templates")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) setTemplates(json.data.templates);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      toast({ title: "Template saved" });
      setOpen(false);
      setForm({ name: "", category: "follow_up", subject: "", body: "" });
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Email Templates</h1>
          <p className="text-xs text-muted">
            Supports variables: {"{{first_name}}"}, {"{{company}}"}, {"{{service}}"}, {"{{meeting_date}}"}, {"{{sender_name}}"}
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New Template
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {templates.map((t) => (
          <Card key={t.id}>
            <CardHeader
              title={t.name}
              description={`Subject: ${renderPreview(t.subject)}`}
              action={<Badge variant="neutral">{t.category.replaceAll("_", " ")}</Badge>}
            />
            <CardContent>
              <pre className="whitespace-pre-wrap font-sans text-xs text-muted">
                {renderPreview(t.body)}
              </pre>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Email Template">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            placeholder="Template name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="initial_inquiry">Initial Inquiry Response</option>
            <option value="follow_up">Lead Follow-up</option>
            <option value="meeting_confirmation">Meeting Confirmation</option>
            <option value="proposal_follow_up">Proposal Follow-up</option>
            <option value="re_engagement">Re-engagement</option>
            <option value="final_follow_up">Final Follow-up</option>
          </Select>
          <Input
            placeholder="Subject line"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
          />
          <Textarea
            rows={5}
            placeholder="Email body..."
            required
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Save Template</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
