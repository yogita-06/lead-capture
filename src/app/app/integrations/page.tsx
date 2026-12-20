"use client";

import * as React from "react";
import { CheckCircle2, Plug, RefreshCw, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface IntegrationItem {
  id: string;
  provider: string;
  status: string;
  envConfigured: boolean;
  lastTestedAt: string | null;
  lastError: string | null;
  config: Record<string, unknown>;
}

const META: Record<string, { title: string; desc: string; configKey: string; placeholder: string }> = {
  gemini: {
    title: "Google Gemini AI",
    desc: "Primary AI provider for lead qualification, draft generation, and sales assistant.",
    configKey: "model",
    placeholder: "gemini-2.5-flash",
  },
  n8n: {
    title: "n8n Automation Webhooks",
    desc: "Authenticated inbound and outbound webhook triggers for extended CRM workflows.",
    configKey: "webhookUrl",
    placeholder: "https://your-n8n-instance.example.com/webhook/lead-intake",
  },
  google_sheets: {
    title: "Google Sheets",
    desc: "Export and log qualified leads to configured Google Sheets spreadsheets.",
    configKey: "spreadsheetId",
    placeholder: "Google Spreadsheet ID",
  },
  google_calendar: {
    title: "Google Calendar",
    desc: "Verify availability and create calendar events for scheduled discovery calls.",
    configKey: "calendarId",
    placeholder: "primary",
  },
  resend: {
    title: "Resend Email Delivery",
    desc: "Transactional email delivery for approved follow-up messages.",
    configKey: "fromAddress",
    placeholder: "sales@yourdomain.com",
  },
  slack: {
    title: "Slack Team Alerts",
    desc: "Post hot-lead notifications to your sales channel.",
    configKey: "channelName",
    placeholder: "#sales-leads",
  },
  hubspot: {
    title: "HubSpot CRM (Optional)",
    desc: "Sync qualified leads and custom AI score properties to HubSpot.",
    configKey: "portalId",
    placeholder: "HubSpot Portal ID",
  },
};

export default function IntegrationsPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<IntegrationItem[]>([]);
  const [editing, setEditing] = React.useState<IntegrationItem | null>(null);
  const [configValue, setConfigValue] = React.useState("");

  const load = React.useCallback(async () => {
    const res = await fetch("/api/integrations");
    const json = await res.json();
    if (json.ok) setItems(json.data.integrations);
  }, []);

  React.useEffect(() => {
    fetch("/api/integrations")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) setItems(json.data.integrations);
      });
  }, []);

  async function handleAction(
    provider: string,
    action: "save" | "test" | "disconnect",
    config: Record<string, unknown> = {}
  ) {
    const res = await fetch("/api/integrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, action, config }),
    });
    const json = await res.json();
    if (res.ok) {
      toast({
        title: `${META[provider]?.title ?? provider}: ${action}`,
        description: json.data.integration.lastError || `Status: ${json.data.integration.status}`,
      });
      setEditing(null);
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">Integrations</h1>
        <p className="text-xs text-muted">
          Live configuration status. Unconfigured providers remain disconnected until verified.
          Google Calendar, Google Sheets, and HubSpot require OAuth/API credentials in your deployment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const info = META[item.provider] ?? {
            title: item.provider,
            desc: "Integration adapter",
            configKey: "endpoint",
            placeholder: "Configuration value",
          };
          const isConnected = item.status === "connected";
          const isUntested = item.status === "configured_untested" || item.envConfigured;
          return (
            <Card key={item.id}>
              <CardHeader
                title={info.title}
                description={info.desc}
                action={
                  <Badge
                    variant={
                      isConnected
                        ? "success"
                        : item.status === "error"
                        ? "danger"
                        : isUntested
                        ? "warning"
                        : "neutral"
                    }
                  >
                    {isConnected
                      ? "Connected"
                      : item.status === "error"
                      ? "Error"
                      : isUntested
                      ? "Configured (Untested)"
                      : "Not configured"}
                  </Badge>
                }
              />
              <CardContent className="space-y-3 text-xs">
                {item.lastError && (
                  <div className="rounded-lg border border-danger/30 bg-danger/10 p-2 text-danger">
                    {item.lastError}
                  </div>
                )}
                {item.envConfigured && (
                  <div className="flex items-center gap-1.5 text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Environment credentials detected</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(item);
                      setConfigValue(String(item.config?.[info.configKey] ?? ""));
                    }}
                  >
                    <Plug className="h-3.5 w-3.5" /> Configure
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleAction(item.provider, "test")}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Test
                  </Button>
                  {isConnected && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleAction(item.provider, "disconnect")}
                    >
                      <Unplug className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Configure ${editing ? META[editing.provider]?.title ?? editing.provider : ""}`}
      >
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const key = META[editing.provider]?.configKey || "endpoint";
              handleAction(editing.provider, "save", { [key]: configValue });
            }}
            className="space-y-4"
          >
            <Input
              placeholder={META[editing.provider]?.placeholder}
              value={configValue}
              onChange={(e) => setConfigValue(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Configuration</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
