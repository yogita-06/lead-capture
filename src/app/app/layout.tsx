import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ensureDbReady } from "@/db/bootstrap";
import { getAuthContext } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

async function AuthenticatedAppShell({ children }: { children: React.ReactNode }) {
  await ensureDbReady();
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }

  return (
    <AppShell user={ctx.user} organization={ctx.organization} role={ctx.role}>
      {children}
    </AppShell>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-sm text-muted">
          Loading workspace...
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
