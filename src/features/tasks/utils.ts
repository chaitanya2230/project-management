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

export function sortTasksByPriorityDesc<
  T extends { id: string; priority: TaskPriority; createdAt: string },
>(tasks: readonly T[]): T[] {
  return [...tasks].sort((a, b) => {
    const rankDiff = TASK_PRIORITY_RANK[b.priority] - TASK_PRIORITY_RANK[a.priority];
    if (rankDiff !== 0) return rankDiff;
    const createdDiff = b.createdAt.localeCompare(a.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });
}
