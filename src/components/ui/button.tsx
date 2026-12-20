import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variant === "primary" && "bg-primary text-white hover:bg-[var(--accent-primary-hover)]",
          variant === "secondary" && "bg-elevated text-foreground hover:bg-border/60",
          variant === "outline" && "border border-border bg-surface text-foreground hover:bg-elevated",
          variant === "ghost" && "text-muted hover:bg-elevated hover:text-foreground",
          variant === "danger" && "bg-danger text-white hover:bg-danger/90",
          size === "sm" && "h-8 px-3 text-xs",
          size === "md" && "h-9 px-4 text-sm",
          size === "lg" && "h-11 px-5 text-sm",
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
