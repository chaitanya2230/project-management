import { describe, expect, it } from "vitest";
import { computeNextPosition, isTaskOverdue, TASK_POSITION_STEP } from "@/features/tasks/utils";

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
});
