"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [saving, setSaving] = React.useState(false);

  const [org, setOrg] = React.useState({
    name: "",
    industry: "",
    website: "",
    timezone: "America/New_York",
    brandAccentColor: "#6366F1",
    scoringWeights: {
      serviceSuitability: 25,
      purchaseIntent: 25,
      budgetSuitability: 20,
      urgency: 20,
      contactCompleteness: 10,
    },
    followUpSettings: {
      defaultDelayHours: 24,
      requireHumanApproval: true,
      dailySendingLimit: 50,
      preferredTone: "consultative",
      businessHoursStart: "09:00",
      businessHoursEnd: "17:00",
    },
  });

  React.useEffect(() => {
    fetch("/api/organization")
      .then((r) => r.json())
      .then((json) => {
        if (json.ok && json.data?.organization) {
          const o = json.data.organization;
          setOrg({
            name: o.name || "",
            industry: o.industry || "",
            website: o.website || "",
            timezone: o.timezone || "America/New_York",
            brandAccentColor: o.brandAccentColor || "#6366F1",
            scoringWeights: o.scoringWeights,
            followUpSettings: o.followUpSettings,
          });
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(org),
      });
      if (res.ok) {
        toast({ title: "Organization settings saved" });
      } else {
        const json = await res.json();
        toast({ title: json.error?.message || "Save failed", type: "error" });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Workspace Settings</h1>
          <p className="text-xs text-muted">
            Configure appearance, organization profile, scoring weights, and follow-up guardrails.
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </div>

      <Card>
        <CardHeader title="Appearance & Theme" description="Choose Light, Dark, or System preference" />
        <CardContent className="flex flex-wrap items-center gap-4">
          <Select
            aria-label="Select theme"
            value={theme ?? "system"}
            onChange={(e) => setTheme(e.target.value)}
            className="w-48"
          >
            <option value="light">Light Mode</option>
            <option value="dark">Dark Mode</option>
            <option value="system">System Default</option>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Organization & White-Label Profile" />
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium mb-1">Organization Name</label>
            <Input
              value={org.name}
              onChange={(e) => setOrg({ ...org, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Industry</label>
            <Input
              value={org.industry}
              onChange={(e) => setOrg({ ...org, industry: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Website</label>
            <Input
              value={org.website}
              onChange={(e) => setOrg({ ...org, website: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Brand Accent Color</label>
            <Input
              type="color"
              value={org.brandAccentColor}
              onChange={(e) => setOrg({ ...org, brandAccentColor: e.target.value })}
              className="h-9 w-24 p-1"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Lead Scoring Weights" description="Configurable weights used by the qualification engine" />
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {(
            [
              ["serviceSuitability", "Service Fit"],
              ["purchaseIntent", "Intent"],
              ["budgetSuitability", "Budget"],
              ["urgency", "Urgency"],
              ["contactCompleteness", "Completeness"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-medium mb-1">{label}</label>
              <Input
                type="number"
                min={0}
                max={100}
                value={org.scoringWeights[key]}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    scoringWeights: {
                      ...org.scoringWeights,
                      [key]: Number(e.target.value),
                    },
                  })
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Follow-up & Safety Rules" />
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium mb-1">Daily Sending Cap</label>
              <Input
                type="number"
                value={org.followUpSettings.dailySendingLimit}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    followUpSettings: {
                      ...org.followUpSettings,
                      dailySendingLimit: Number(e.target.value),
                    },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Business Hours Start</label>
              <Input
                value={org.followUpSettings.businessHoursStart}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    followUpSettings: {
                      ...org.followUpSettings,
                      businessHoursStart: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Business Hours End</label>
              <Input
                value={org.followUpSettings.businessHoursEnd}
                onChange={(e) =>
                  setOrg({
                    ...org,
                    followUpSettings: {
                      ...org.followUpSettings,
                      businessHoursEnd: e.target.value,
                    },
                  })
                }
              />
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={org.followUpSettings.requireHumanApproval}
              onChange={(e) =>
                setOrg({
                  ...org,
                  followUpSettings: {
                    ...org.followUpSettings,
                    requireHumanApproval: e.target.checked,
                  },
                })
              }
            />
            <span>Require explicit human approval before sending follow-up emails</span>
          </label>
        </CardContent>
      </Card>
    </form>
  );
}
