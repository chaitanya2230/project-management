export interface DependencyEdge {
  predecessorTaskId: string;
  successorTaskId: string;
}

/**
 * Pure graph cycle check matching private.prevent_task_dependency_cycle().
 * Returns true if adding predecessor -> successor creates a self-loop or cycle.
 */
export function wouldCreateCycle(
  existingEdges: DependencyEdge[],
  predecessorTaskId: string,
  successorTaskId: string,
): boolean {
  if (predecessorTaskId === successorTaskId) return true;

  const adjacency = new Map<string, string[]>();
  for (const edge of existingEdges) {
    const list = adjacency.get(edge.predecessorTaskId) ?? [];
    list.push(edge.successorTaskId);
    adjacency.set(edge.predecessorTaskId, list);
  }

  const visited = new Set<string>();
  const stack: string[] = [successorTaskId];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || visited.has(current)) continue;
    if (current === predecessorTaskId) return true;
    visited.add(current);
    const nextNodes = adjacency.get(current) ?? [];
    for (const next of nextNodes) {
      if (!visited.has(next)) stack.push(next);
    }
  }
  return false;
}

export function computeMilestoneProgress(totalTasks: number, doneTasks: number): number {
  if (totalTasks <= 0) return 0;
  return Math.min(100, Math.round((doneTasks / totalTasks) * 100));
}

export function formatYearMonth(year: number, monthIndex0: number): string {
  const m = String(monthIndex0 + 1).padStart(2, "0");
  return `${year}-${m}`;
}

/**
 * Returns timezone-safe YYYY-MM-DD strings for a calendar month grid (Sunday start).
 */
export function buildCalendarMonthCells(year: number, monthIndex0: number): (string | null)[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const startWeekday = firstDay.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [];

  for (let i = 0; i < startWeekday; i += 1) cells.push(null);
  const prefix = formatYearMonth(year, monthIndex0);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`${prefix}-${String(d).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
