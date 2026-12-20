import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: "neutral" | "primary" | "success" | "warning" | "danger";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        variant === "neutral" && "bg-elevated text-muted border border-border",
        variant === "primary" && "bg-primary/12 text-primary border border-primary/20",
        variant === "success" && "bg-success/12 text-success border border-success/20",
        variant === "warning" && "bg-warning/12 text-warning border border-warning/20",
        variant === "danger" && "bg-danger/12 text-danger border border-danger/20",
        className
      )}
    >
      {children}
    </span>
  );
}
