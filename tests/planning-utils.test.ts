import { describe, expect, it } from "vitest";
import {
  buildCalendarMonthCells,
  computeMilestoneProgress,
  wouldCreateCycle,
} from "@/features/planning/utils";

describe("planning utilities", () => {
  it("detects self-dependencies and circular dependency chains", () => {
    expect(wouldCreateCycle([], "A", "A")).toBe(true);
    const edges = [
      { predecessorTaskId: "A", successorTaskId: "B" },
      { predecessorTaskId: "B", successorTaskId: "C" },
    ];
    expect(wouldCreateCycle(edges, "C", "A")).toBe(true);
    expect(wouldCreateCycle(edges, "A", "D")).toBe(false);
    expect(wouldCreateCycle(edges, "C", "D")).toBe(false);
  });

  it("computes milestone completion percentage safely", () => {
    expect(computeMilestoneProgress(0, 0)).toBe(0);
    expect(computeMilestoneProgress(4, 2)).toBe(50);
    expect(computeMilestoneProgress(3, 3)).toBe(100);
  });

  it("builds timezone-safe calendar month cells divisible by 7", () => {
    const cells = buildCalendarMonthCells(2026, 11); // December 2026
    expect(cells.length % 7).toBe(0);
    expect(cells).toContain("2026-12-01");
    expect(cells).toContain("2026-12-31");
  });
});
