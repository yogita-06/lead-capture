"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export function BlurText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const words = text.split(" ");

  if (reduced) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={cn("inline-flex flex-wrap justify-center", className)}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <motion.span
            initial={{ opacity: 0, filter: "blur(8px)", y: 8 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            transition={{ duration: 0.45, delay: idx * 0.05, ease: "easeOut" }}
            className="inline-block"
          >
            {word}
          </motion.span>
          {idx < words.length - 1 && <span className="whitespace-pre"> </span>}
        </React.Fragment>
      ))}
    </span>
  );
}

export function SplitText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <span className={className}>{text}</span>;

  return (
    <motion.span
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className={cn("inline-block", className)}
    >
      {text}
    </motion.span>
  );
}

export function ScrollReveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.45, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Aurora({ className }: { className?: string }) {
  const reduced = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        className
      )}
    >
      <div
        className={cn(
          "absolute -top-40 left-1/2 h-[440px] w-[780px] -translate-x-1/2 rounded-full opacity-20 blur-3xl dark:opacity-25",
          !reduced && "transition-transform duration-1000"
        )}
        style={{
          background:
            "radial-gradient(ellipse at center, #6366F1 0%, #8B5CF6 45%, transparent 75%)",
        }}
      />
    </div>
  );
}

export function SpotlightCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState({ x: 0, y: 0, active: false });

  return (
    <div
      ref={cardRef}
      onMouseMove={(e) => {
        const rect = cardRef.current?.getBoundingClientRect();
        if (!rect) return;
        setPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onMouseLeave={() => setPos((p) => ({ ...p, active: false }))}
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-surface p-6 transition-colors",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${pos.x}px ${pos.y}px, rgba(99, 102, 241, 0.10), transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function CountUp({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = React.useState(value);

  React.useEffect(() => {
    if (reduced) {
      return;
    }
    const start = performance.now();
    const duration = 550;
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  const effectiveValue = reduced ? value : display;
  const formatted =
    decimals > 0
      ? effectiveValue.toFixed(decimals)
      : new Intl.NumberFormat("en-US").format(Math.round(effectiveValue));

  return (
    <span className={cn("tabular-nums", className)} aria-label={`${prefix}${value}${suffix}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function AnimatedList({
  items,
  className,
}: {
  items: Array<{ id: string; content: React.ReactNode }>;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <div className={cn("space-y-2", className)}>
      {items.map((item, idx) =>
        reduced ? (
          <div key={item.id}>{item.content}</div>
        ) : (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.25) }}
          >
            {item.content}
          </motion.div>
        )
      )}
    </div>
  );
}

export function Magnet({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });

  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2) * 0.14;
        const y = (e.clientY - rect.top - rect.height / 2) * 0.14;
        setOffset({ x, y });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className={cn("inline-block", className)}
    >
      {children}
    </motion.div>
  );
}

export function ClickSpark({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [sparks, setSparks] = React.useState<Array<{ id: number; x: number; y: number }>>([]);

  return (
    <div
      className={cn("relative inline-block", className)}
      onClick={(e) => {
        if (reduced) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const id = Date.now();
        setSparks((prev) => [
          ...prev.slice(-3),
          { id, x: e.clientX - rect.left, y: e.clientY - rect.top },
        ]);
        setTimeout(() => {
          setSparks((prev) => prev.filter((s) => s.id !== id));
        }, 450);
      }}
    >
      {children}
      {sparks.map((s) => (
        <span
          key={s.id}
          aria-hidden="true"
          className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary opacity-0 animate-ping"
          style={{ left: s.x, top: s.y }}
        />
      ))}
    </div>
  );
}

export function ShinyText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "animate-shiny-text bg-gradient-to-r from-primary via-secondary to-primary bg-clip-text font-medium text-transparent",
        className
      )}
    >
      {text}
    </span>
  );
}

export function Stepper({
  steps,
  currentStep,
}: {
  steps: Array<{ number: number; title: string; subtitle?: string }>;
  currentStep: number;
}) {
  return (
    <nav aria-label="Onboarding progress" className="w-full">
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {steps.map((step) => {
          const isComplete = step.number < currentStep;
          const isCurrent = step.number === currentStep;
          return (
            <li
              key={step.number}
              className={cn(
                "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                isCurrent
                  ? "border-primary bg-primary/10 text-foreground"
                  : isComplete
                  ? "border-success/40 bg-success/10 text-foreground"
                  : "border-border bg-surface text-muted"
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                  isCurrent
                    ? "bg-primary text-white"
                    : isComplete
                    ? "bg-success text-white"
                    : "bg-elevated text-muted"
                )}
              >
                {isComplete ? "✓" : step.number}
              </span>
              <div className="min-w-0">
                <div className="truncate font-medium">{step.title}</div>
                {step.subtitle && (
                  <div className="truncate text-xs text-muted">{step.subtitle}</div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
