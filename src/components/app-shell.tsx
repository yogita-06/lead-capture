"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  Calendar,
  Command,
  FileText,
  GitBranch,
  Inbox,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Plug,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { AnimatedList } from "@/components/reactbits";
import { useToast } from "@/components/ui/toast";
import { cn, formatRelativeDate } from "@/lib/utils";

interface NavGroup {
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/app", label: "Overview", icon: LayoutDashboard },
      { href: "/app/leads", label: "Leads", icon: Users },
      { href: "/app/pipeline", label: "Sales Pipeline", icon: Kanban },
      { href: "/app/contacts", label: "Contacts", icon: UserCheck },
      { href: "/app/appointments", label: "Appointments", icon: Calendar },
    ],
  },
  {
    label: "Automation",
    items: [
      { href: "/app/workflows", label: "Workflows", icon: Workflow },
      { href: "/app/sequences", label: "Follow-ups", icon: Repeat },
      { href: "/app/inbox", label: "Inbox", icon: Inbox },
      { href: "/app/templates", label: "Templates", icon: FileText },
    ],
  },
  {
    label: "Insights",
    items: [
      { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/app/reports", label: "Reports", icon: GitBranch },
      { href: "/app/assistant", label: "AI Assistant", icon: Bot },
    ],
  },
  {
    label: "Configuration",
    items: [
      { href: "/app/integrations", label: "Integrations", icon: Plug },
      { href: "/app/team", label: "Team", icon: Users },
      { href: "/app/settings", label: "Settings", icon: Settings },
    ],
  },
];

export interface AppShellUser {
  id: string;
  name: string;
  email: string;
}

export interface AppShellOrg {
  id: string;
  name: string;
  slug: string;
  isDemo: boolean;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  href: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AppShell({
  user,
  organization,
  role,
  children,
}: {
  user: AppShellUser;
  organization: AppShellOrg;
  role: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [cmdQuery, setCmdQuery] = React.useState("");
  const [createLeadOpen, setCreateLeadOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [resettingDemo, setResettingDemo] = React.useState(false);

  const [newLead, setNewLead] = React.useState({
    firstName: "",
    lastName: "",
    email: "",
    company: "",
    phone: "",
    serviceInterested: "AI Lead Automation",
    budgetRange: "$8,000 - $15,000",
    timeline: "Within 1 month",
    message: "",
  });
  const [creatingLead, setCreatingLead] = React.useState(false);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const json = await res.json();
        setNotifications(json.data?.notifications ?? []);
        setUnreadCount(json.data?.unreadCount ?? 0);
      }
    } catch {
      // ignore
    }
  }, []);

  React.useEffect(() => {
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) {
          setNotifications(json.data?.notifications ?? []);
          setUnreadCount(json.data?.unreadCount ?? 0);
        }
      })
      .catch(() => {});
  }, []);

  // Global Cmd/Ctrl+K command palette shortcut (ignoring when typing inside inputs)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!isInput) {
          e.preventDefault();
          setCmdOpen((v) => !v);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  async function handleResetDemo() {
    setResettingDemo(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      if (res.ok) {
        toast({ title: "Demo workspace reset", description: "Fresh fictional sample data restored." });
        router.refresh();
        window.location.reload();
      }
    } finally {
      setResettingDemo(false);
    }
  }

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    setCreatingLead(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLead),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not create lead",
          description: json.error?.message || "Check fields",
          type: "error",
        });
        return;
      }
      toast({
        title: "Lead created & qualified",
        description: `Score: ${json.data.lead.qualificationScore}/100 (${json.data.lead.classification})`,
      });
      setCreateLeadOpen(false);
      setNewLead({
        firstName: "",
        lastName: "",
        email: "",
        company: "",
        phone: "",
        serviceInterested: "AI Lead Automation",
        budgetRange: "$8,000 - $15,000",
        timeline: "Within 1 month",
        message: "",
      });
      router.push(`/app/leads/${json.data.lead.id}`);
    } finally {
      setCreatingLead(false);
    }
  }

  async function handleMarkAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    loadNotifications();
  }

  const allRoutes = NAV_GROUPS.flatMap((g) => g.items);
  const currentNav = allRoutes.find((r) =>
    r.href === "/app" ? pathname === "/app" : pathname.startsWith(r.href)
  );

  const filteredCommands = allRoutes.filter((r) =>
    r.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface">
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <BrandLogo href="/app" />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {group.label}
              </div>
              <nav className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/app"
                      ? pathname === "/app"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-muted hover:bg-elevated hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        <div className="border-t border-border p-3">
          <div className="rounded-lg bg-elevated/70 p-3 text-xs">
            <div className="font-semibold text-foreground truncate">{organization.name}</div>
            <div className="mt-0.5 flex items-center justify-between text-muted">
              <span className="capitalize">{role.replace("_", " ")}</span>
              {organization.isDemo && <Badge variant="warning">Demo</Badge>}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-border bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <BrandLogo href="/app" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-1.5 text-muted hover:bg-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.href === "/app"
                          ? pathname === "/app"
                          : pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium",
                            active
                              ? "bg-primary/10 text-primary"
                              : "text-muted hover:bg-elevated hover:text-foreground"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {organization.isDemo && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-foreground sm:px-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-warning" />
              <span>
                <strong>Interactive Demo Mode:</strong> Exploring fictional sample data for{" "}
                <em>{organization.name}</em>. External emails and calendar events are safely simulated.
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetDemo}
              disabled={resettingDemo}
              className="h-7 text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              {resettingDemo ? "Resetting..." : "Reset Demo"}
            </Button>
          </div>
        )}

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-border p-2 text-foreground lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-muted">Workspace</span>
              <span className="hidden sm:inline text-muted">/</span>
              <span className="font-semibold text-foreground truncate">
                {currentNav?.label ?? "Workspace"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs text-muted hover:text-foreground cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search or jump...</span>
              <kbd className="rounded bg-elevated px-1.5 py-0.5 text-[10px] font-mono">
                <Command className="inline h-2.5 w-2.5" />K
              </kbd>
            </button>

            <Button size="sm" onClick={() => setCreateLeadOpen(true)}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Lead</span>
            </Button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-elevated cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-surface p-3 shadow-xl z-50">
                  <div className="flex items-center justify-between border-b border-border pb-2 mb-2">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs text-primary hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted">No notifications yet.</p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto">
                      <AnimatedList
                        items={notifications.slice(0, 8).map((n) => ({
                          id: n.id,
                          content: (
                            <Link
                              href={n.href || "/app"}
                              onClick={() => setNotifOpen(false)}
                              className={cn(
                                "block rounded-lg border p-2.5 text-xs transition-colors hover:bg-elevated",
                                n.isRead ? "border-border bg-background" : "border-primary/30 bg-primary/5"
                              )}
                            >
                              <div className="font-semibold text-foreground">{n.title}</div>
                              <div className="mt-0.5 text-muted line-clamp-2">{n.message}</div>
                              <div className="mt-1 text-[10px] text-muted">
                                {formatRelativeDate(n.createdAt)}
                              </div>
                            </Link>
                          ),
                        }))}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <ThemeToggle />

            <button
              type="button"
              onClick={handleLogout}
              title={`Signed in as ${user.name} (${user.email}) — Click to sign out`}
              aria-label="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted hover:bg-elevated hover:text-foreground cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Command Palette Modal */}
      <Modal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        title="Command Palette"
        description="Jump quickly to any LeadPilot AI module"
      >
        <Input
          autoFocus
          placeholder="Type a page or action..."
          value={cmdQuery}
          onChange={(e) => setCmdQuery(e.target.value)}
        />
        <div className="mt-3 max-h-64 overflow-y-auto space-y-1">
          {filteredCommands.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  setCmdQuery("");
                  router.push(item.href);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-elevated cursor-pointer"
              >
                <Icon className="h-4 w-4 text-primary" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Quick Create Lead Modal */}
      <Modal
        open={createLeadOpen}
        onClose={() => setCreateLeadOpen(false)}
        title="Capture New Lead"
        description="Validates, saves, and runs AI qualification automatically."
      >
        <form onSubmit={handleCreateLead} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">First Name *</label>
              <Input
                required
                value={newLead.firstName}
                onChange={(e) => setNewLead({ ...newLead, firstName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Last Name</label>
              <Input
                value={newLead.lastName}
                onChange={(e) => setNewLead({ ...newLead, lastName: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Email *</label>
              <Input
                type="email"
                required
                value={newLead.email}
                onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Company</label>
              <Input
                value={newLead.company}
                onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Budget Range</label>
              <Select
                value={newLead.budgetRange}
                onChange={(e) => setNewLead({ ...newLead, budgetRange: e.target.value })}
              >
                <option value="$1,500 - $3,000">$1,500 - $3,000</option>
                <option value="$3,000 - $8,000">$3,000 - $8,000</option>
                <option value="$8,000 - $15,000">$8,000 - $15,000</option>
                <option value="$15,000 - $35,000">$15,000 - $35,000</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Timeline</label>
              <Select
                value={newLead.timeline}
                onChange={(e) => setNewLead({ ...newLead, timeline: e.target.value })}
              >
                <option value="Immediate (2 weeks)">Immediate (2 weeks)</option>
                <option value="Within 1 month">Within 1 month</option>
                <option value="1-3 months">1-3 months</option>
                <option value="Exploring">Exploring</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Requirements / Notes</label>
            <Textarea
              rows={3}
              value={newLead.message}
              onChange={(e) => setNewLead({ ...newLead, message: e.target.value })}
              placeholder="Describe the prospect's goals..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateLeadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creatingLead}>
              {creatingLead ? "Qualifying & Saving..." : "Create & Qualify Lead"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
