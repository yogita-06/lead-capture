"use client";

import * as React from "react";
import { Calendar as CalendarIcon, Plus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface Appointment {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  timezone: string;
  status: string;
  meetingLink: string | null;
  leadFirstName: string | null;
  leadLastName: string | null;
  leadCompany: string | null;
}

export default function AppointmentsPage() {
  const { toast } = useToast();
  const [appointments, setAppointments] = React.useState<Appointment[]>([]);
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [startTime, setStartTime] = React.useState(() => {
    const d = new Date(Date.now() + 72 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });

  const load = React.useCallback(async () => {
    const res = await fetch("/api/appointments");
    const json = await res.json();
    if (json.ok) setAppointments(json.data.appointments);
  }, []);

  React.useEffect(() => {
    fetch("/api/appointments")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) setAppointments(json.data.appointments);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const start = new Date(startTime);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        idempotencyKey: `appt_${title}_${start.getTime()}`,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: json.error?.message || "Conflict detected", type: "error" });
      return;
    }
    toast({ title: "Appointment scheduled" });
    setOpen(false);
    setTitle("");
    load();
  }

  async function handleCancel(id: string) {
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "cancelled" }),
    });
    if (res.ok) {
      toast({ title: "Appointment cancelled" });
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Appointments &amp; Scheduling</h1>
          <p className="text-xs text-muted">
            Availability-checked bookings with Google Calendar adapter support.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Schedule Meeting
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {appointments.map((a) => (
          <Card key={a.id}>
            <CardHeader
              title={a.title}
              description={
                a.leadFirstName
                  ? `${a.leadFirstName} ${a.leadLastName} (${a.leadCompany || "Individual"})`
                  : "Internal / General"
              }
              action={
                <Badge variant={a.status === "cancelled" ? "danger" : "success"}>
                  {a.status}
                </Badge>
              }
            />
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-foreground">
                <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                <span>
                  {new Date(a.startTime).toLocaleString()} ({a.timezone})
                </span>
              </div>
              {a.status === "scheduled" && (
                <Button size="sm" variant="outline" onClick={() => handleCancel(a.id)}>
                  <XCircle className="h-3.5 w-3.5 text-danger" /> Cancel
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Appointment">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input
            placeholder="Meeting title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Input
            type="datetime-local"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Confirm Slot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
