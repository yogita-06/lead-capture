"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, Phone, Building2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ContactLead {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  company: string | null;
  sourceName: string;
}

export default function ContactsPage() {
  const [items, setItems] = React.useState<ContactLead[]>([]);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    fetch(`/api/leads?pageSize=50&search=${encodeURIComponent(search)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) setItems(json.data.items);
      });
  }, [search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Contacts</h1>
          <p className="text-xs text-muted">Directory of active prospects across your workspace.</p>
        </div>
        <Input
          placeholder="Search contacts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-60"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <Link key={c.id} href={`/app/leads/${c.id}`}>
            <Card className="hover:border-primary/50 transition-colors h-full">
              <CardContent className="p-4 space-y-2 text-xs">
                <div className="text-sm font-semibold text-foreground">
                  {c.firstName} {c.lastName}
                </div>
                <div className="flex items-center gap-1.5 text-muted">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>{c.company || "Individual"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted">
                  <Mail className="h-3.5 w-3.5" />
                  <span className="truncate">{c.email}</span>
                </div>
                {c.phone && (
                  <div className="flex items-center gap-1.5 text-muted">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{c.phone}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
