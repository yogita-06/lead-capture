"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div
        className={cn(
          "h-9 w-9 rounded-lg border border-border bg-surface",
          className
        )}
        aria-hidden="true"
      />
    );
  }

  const nextTheme = theme === "light" ? "dark" : theme === "dark" ? "system" : "light";

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`Switch theme (current: ${theme ?? "system"})`}
      title={`Theme: ${theme ?? "system"} (click to cycle)`}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors",
        className
      )}
    >
      {theme === "system" ? (
        <Monitor className="h-4 w-4 text-muted" />
      ) : resolvedTheme === "dark" ? (
        <Moon className="h-4 w-4 text-primary" />
      ) : (
        <Sun className="h-4 w-4 text-warning" />
      )}
      <span className="hidden sm:inline capitalize">{theme ?? "system"}</span>
    </button>
  );
}
