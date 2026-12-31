import type { TaskPriority, TaskStatus } from "@/types/domain";

export const TASK_PAGE_SIZE = 25;
export const TASK_POSITION_STEP = 1000;

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const TASK_PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isTaskOverdue(dueDate: string | null, status: TaskStatus): boolean {
  if (!dueDate || status === "done") return false;
  return dueDate < todayIsoDate();
}

export function computeNextPosition(existingPositions: number[]): number {
  if (existingPositions.length === 0) return TASK_POSITION_STEP;
  const max = Math.max(...existingPositions);
  if (!Number.isFinite(max) || max >= 1e14) return TASK_POSITION_STEP;
  return max + TASK_POSITION_STEP;
}

export function getPriorityBadgeClasses(priority: TaskPriority): string {
  switch (priority) {
    case "urgent":
      return "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300";
    case "high":
      return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300";
    case "medium":
      return "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300";
    default:
      return "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]";
  }
}
