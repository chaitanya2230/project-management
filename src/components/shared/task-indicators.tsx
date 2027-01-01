import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskPriority, TaskStatus } from "@/types/domain";

const AVATAR_TONES = [
  "bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300",
  "bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300",
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300",
  "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300",
  "bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300",
] as const;

export function getInitialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TB";
  if (parts.length === 1) return (parts[0] ?? "TB").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

function getToneIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash % AVATAR_TONES.length;
}

export function UserAvatar({
  name,
  size = "sm",
  className,
}: {
  name: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  const tone = AVATAR_TONES[getToneIndex(name)] ?? AVATAR_TONES[0];
  const sizeClass =
    size === "xs"
      ? "h-5 w-5 text-[10px]"
      : size === "md"
        ? "h-9 w-9 text-xs"
        : "h-7 w-7 text-[11px]";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset ring-black/5 dark:ring-white/10",
        tone,
        sizeClass,
        className,
      )}
    >
      {getInitialsFromName(name)}
    </span>
  );
}

const STATUS_META: Record<
  TaskStatus,
  { label: string; icon: typeof Circle; dot: string; badge: string; iconColor: string }
> = {
  todo: {
    label: "To Do",
    icon: Circle,
    dot: "bg-slate-400 dark:bg-slate-500",
    badge: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground-secondary)]",
    iconColor: "text-slate-500 dark:text-slate-400",
  },
  in_progress: {
    label: "In Progress",
    icon: Clock,
    dot: "bg-sky-500 dark:bg-sky-400",
    badge: "border-[var(--info-border)] bg-[var(--info-subtle)] text-[var(--info)]",
    iconColor: "text-[var(--info)]",
  },
  done: {
    label: "Done",
    icon: CheckCircle2,
    dot: "bg-emerald-500 dark:bg-emerald-400",
    badge: "border-[var(--success-border)] bg-[var(--success-subtle)] text-[var(--success)]",
    iconColor: "text-[var(--success)]",
  },
};

export function getStatusMeta(status: TaskStatus) {
  return STATUS_META[status];
}

export function StatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap",
        meta.badge,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; icon: typeof ArrowRight; classes: string }
> = {
  urgent: {
    label: "Urgent",
    icon: AlertTriangle,
    classes:
      "border-[var(--destructive-border)] bg-[var(--destructive-subtle)] text-[var(--destructive)]",
  },
  high: {
    label: "High",
    icon: ArrowUp,
    classes: "border-[var(--warning-border)] bg-[var(--warning-subtle)] text-[var(--warning)]",
  },
  medium: {
    label: "Medium",
    icon: ArrowRight,
    classes: "border-[var(--info-border)] bg-[var(--info-subtle)] text-[var(--info)]",
  },
  low: {
    label: "Low",
    icon: ArrowDown,
    classes: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]",
  },
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap",
        meta.classes,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function DueDateChip({
  dueDate,
  overdue = false,
  showOverdueLabel = false,
  className,
}: {
  dueDate: string;
  overdue?: boolean;
  showOverdueLabel?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-4 tabular-nums",
        overdue
          ? "border border-[var(--destructive-border)] bg-[var(--destructive-subtle)] font-medium text-[var(--destructive)]"
          : "text-[var(--muted-foreground)]",
        className,
      )}
    >
      <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
      {dueDate}
      {overdue && showOverdueLabel ? <span className="font-sans">· Overdue</span> : null}
    </span>
  );
}
