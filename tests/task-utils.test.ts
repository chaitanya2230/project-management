import { describe, expect, it } from "vitest";
import {
  computeNextPosition,
  isTaskOverdue,
  sortTasksByPriorityDesc,
  TASK_POSITION_STEP,
} from "@/features/tasks/utils";

describe("task utility helpers", () => {
  it("computes next Kanban position cleanly", () => {
    expect(computeNextPosition([])).toBe(TASK_POSITION_STEP);
    expect(computeNextPosition([1000, 3000, 2000])).toBe(4000);
  });

  it("marks past non-done tasks as overdue and ignores done or future tasks", () => {
    expect(isTaskOverdue("2000-01-01", "todo")).toBe(true);
    expect(isTaskOverdue("2000-01-01", "in_progress")).toBe(true);
    expect(isTaskOverdue("2000-01-01", "done")).toBe(false);
    expect(isTaskOverdue("2999-12-31", "todo")).toBe(false);
    expect(isTaskOverdue(null, "todo")).toBe(false);
  });

  it("sorts tasks by urgency rank instead of alphabetical text order", () => {
    const sorted = sortTasksByPriorityDesc([
      { id: "m", priority: "medium", createdAt: "2026-01-02T00:00:00Z" },
      { id: "l", priority: "low", createdAt: "2026-01-03T00:00:00Z" },
      { id: "h-old", priority: "high", createdAt: "2026-01-01T00:00:00Z" },
      { id: "h-new", priority: "high", createdAt: "2026-01-04T00:00:00Z" },
      { id: "h-same-b", priority: "high", createdAt: "2026-01-04T00:00:00Z" },
      { id: "h-same-a", priority: "high", createdAt: "2026-01-04T00:00:00Z" },
      { id: "u", priority: "urgent", createdAt: "2026-01-01T00:00:00Z" },
    ]);
    expect(sorted.map((t) => t.id)).toEqual([
      "u",
      "h-new",
      "h-same-a",
      "h-same-b",
      "h-old",
      "m",
      "l",
    ]);
  });
});
