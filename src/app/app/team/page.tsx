"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Invitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

export default function TeamPage() {
  const { toast } = useToast();
  const [members, setMembers] = React.useState<Member[]>([]);
  const [invitations, setInvitations] = React.useState<Invitation[]>([]);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("sales_rep");

  const load = React.useCallback(async () => {
    const res = await fetch("/api/team");
    const json = await res.json();
    if (json.ok) {
      setMembers(json.data.members);
      setInvitations(json.data.invitations);
    }
  }, []);

  React.useEffect(() => {
    fetch("/api/team")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) {
          setMembers(json.data.members);
          setInvitations(json.data.invitations);
        }
      });
  }, []);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ title: json.error?.message || "Invite failed", type: "error" });
      return;
    }
    toast({ title: "Team invitation created" });
    setEmail("");
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Team &amp; Access Control</h1>
        <p className="text-xs text-muted">
          Manage workspace members and server-enforced roles (Owner, Admin, Sales Rep, Viewer).
        </p>
      </div>

      <Card>
        <CardHeader title="Invite Team Member" />
        <CardContent>
          <form onSubmit={handleInvite} className="flex flex-wrap gap-3">
            <Input
              type="email"
              required
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 min-w-[200px]"
            />
            <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-44">
              <option value="admin">Administrator</option>
              <option value="sales_rep">Sales Representative</option>
              <option value="viewer">Viewer</option>
            </Select>
            <Button type="submit">
              <UserPlus className="h-4 w-4" /> Send Invite
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Organization Members" />
        <CardContent className="divide-y divide-border p-0">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between px-5 py-3.5 text-sm">
              <div>
                <div className="font-medium text-foreground">{m.name}</div>
                <div className="text-xs text-muted">{m.email}</div>
              </div>
              <Badge variant="primary" className="capitalize">
                {m.role.replace("_", " ")}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {invitations.length > 0 && (
        <Card>
          <CardHeader title="Pending Invitations" />
          <CardContent className="divide-y divide-border p-0">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between px-5 py-3 text-xs">
                <span>{inv.email}</span>
                <Badge variant="warning">{inv.role}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
