import * as React from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  icon?: React.ReactNode;
  tone?: "default" | "primary" | "info" | "success" | "destructive" | "warning";
  hint?: string;
  className?: string;
}

const TONE_ICON_BG: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-[var(--surface-muted)] text-[var(--muted-foreground)]",
  primary: "bg-[var(--primary-subtle)] text-[var(--primary)]",
  info: "bg-[var(--info-subtle)] text-[var(--info)]",
  success: "bg-[var(--success-subtle)] text-[var(--success)]",
  warning: "bg-[var(--warning-subtle)] text-[var(--warning)]",
  destructive: "bg-[var(--destructive-subtle)] text-[var(--destructive)]",
};

export function StatCard({ label, value, icon, tone = "default", hint, className }: StatCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--border-strong)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--muted-foreground)]">{label}</span>
        {icon ? (
          <span
            className={cn(
              "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
              TONE_ICON_BG[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "text-2xl leading-none font-semibold tracking-tight tabular-nums",
            tone === "destructive" && typeof value === "number" && value > 0
              ? "text-[var(--destructive)]"
              : "text-[var(--foreground)]",
          )}
        >
          {value}
        </span>
        {hint ? <span className="text-[11px] text-[var(--muted-foreground)]">{hint}</span> : null}
      </div>
    </div>
  );
}
