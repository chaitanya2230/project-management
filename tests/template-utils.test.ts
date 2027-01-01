import { describe, expect, it } from "vitest";
import type { TemplatePayload } from "@/features/templates/schemas";
import {
  addBusinessDaysIso,
  applyDateHandlingToStructure,
  buildProjectStructureFromTemplate,
  getTemplateStats,
  isWeekendIso,
  normalizeTemplatePayload,
  snapToNextBusinessDay,
} from "@/features/templates/utils";

const USER_IN_WS = "11111111-1111-4111-8111-111111111111";
const USER_OUTSIDE = "22222222-2222-4222-8222-222222222222";

const SAMPLE_PAYLOAD: TemplatePayload = {
  version: 1,
  projectDescription: "Launch checklist",
  enabledModules: { tasks: true, kanban: true, calendar: true, discussions: true },
  taskLists: [{ key: "list_1", name: "Prep", description: null, position: 1000 }],
  tasks: [
    {
      key: "task_1",
      listKey: "list_1",
      milestoneKey: "ms_1",
      parentKey: null,
      title: "Kickoff",
      description: null,
      status: "todo",
      priority: "high",
      position: 1000,
      startDate: "2026-01-05", // Monday
      dueDate: "2026-01-07", // Wednesday (2 days / 2 biz days)
      assigneeId: USER_IN_WS,
    },
    {
      key: "task_2",
      listKey: "list_1",
      milestoneKey: null,
      parentKey: "task_1",
      title: "Follow-up",
      description: null,
      status: "todo",
      priority: "medium",
      position: 2000,
      startDate: "2026-01-09", // Friday
      dueDate: "2026-01-12", // Monday
      assigneeId: USER_OUTSIDE,
    },
    {
      key: "task_3",
      listKey: "list_1",
      milestoneKey: null,
      parentKey: null,
      title: "Undated backlog",
      description: null,
      status: "todo",
      priority: "low",
      position: 3000,
      startDate: null,
      dueDate: null,
      assigneeId: null,
    },
  ],
  milestones: [
    { key: "ms_1", title: "Alpha", description: null, dueDate: "2026-01-12" },
  ],
  dependencies: [
    { predecessorKey: "task_1", successorKey: "task_2" },
    { predecessorKey: "task_2", successorKey: "task_3" },
  ],
};

describe("template utilities", () => {
  it("computes accurate stats across lists, tasks, subtasks, milestones, and dates", () => {
    const stats = getTemplateStats(SAMPLE_PAYLOAD);
    expect(stats.taskListCount).toBe(1);
    expect(stats.taskCount).toBe(3);
    expect(stats.subtaskCount).toBe(1);
    expect(stats.milestoneCount).toBe(1);
    expect(stats.dependencyCount).toBe(2);
    expect(stats.earliestDate).toBe("2026-01-05");
    expect(stats.latestDate).toBe("2026-01-12");
  });

  it("keeps original dates untouched in keep mode and never invents dates", () => {
    const res = applyDateHandlingToStructure(SAMPLE_PAYLOAD.tasks, SAMPLE_PAYLOAD.milestones, {
      mode: "keep",
    });
    expect(res.tasks[0]?.startDate).toBe("2026-01-05");
    expect(res.tasks[0]?.dueDate).toBe("2026-01-07");
    expect(res.tasks[2]?.startDate).toBeNull();
    expect(res.tasks[2]?.dueDate).toBeNull();
  });

  it("clears task dates in clear mode and skips milestones without a fallback date", () => {
    const skipped = applyDateHandlingToStructure(
      SAMPLE_PAYLOAD.tasks,
      SAMPLE_PAYLOAD.milestones,
      { mode: "clear" },
    );
    expect(skipped.tasks[0]?.startDate).toBeNull();
    expect(skipped.tasks[0]?.dueDate).toBeNull();
    expect(skipped.milestones).toHaveLength(0);

    const withFallback = applyDateHandlingToStructure(
      SAMPLE_PAYLOAD.tasks,
      SAMPLE_PAYLOAD.milestones,
      { mode: "clear", clearModeMilestoneDate: "2026-05-01" },
    );
    expect(withFallback.milestones[0]?.dueDate).toBe("2026-05-01");
  });

  it("shifts dates preserving relative intervals and durations without inventing undated dates", () => {
    const res = applyDateHandlingToStructure(SAMPLE_PAYLOAD.tasks, SAMPLE_PAYLOAD.milestones, {
      mode: "shift",
      newStartDate: "2026-02-05", // +31 days
      skipWeekends: false,
    });
    expect(res.tasks[0]?.startDate).toBe("2026-02-05");
    expect(res.tasks[0]?.dueDate).toBe("2026-02-07"); // duration = 2 days preserved
    expect(res.milestones[0]?.dueDate).toBe("2026-02-12"); // +7 days offset preserved
    expect(res.tasks[2]?.startDate).toBeNull();
    expect(res.tasks[2]?.dueDate).toBeNull();
  });

  it("skips weekends when shifting dates with skipWeekends enabled", () => {
    expect(snapToNextBusinessDay("2026-01-10")).toBe("2026-01-12"); // Saturday -> Monday
    expect(addBusinessDaysIso("2026-01-09", 1)).toBe("2026-01-12"); // Friday + 1 biz day -> Monday

    const res = applyDateHandlingToStructure(SAMPLE_PAYLOAD.tasks, SAMPLE_PAYLOAD.milestones, {
      mode: "shift",
      newStartDate: "2026-01-10", // Saturday -> snapped to Mon 2026-01-12
      skipWeekends: true,
    });
    expect(res.tasks[0]?.startDate).toBe("2026-01-12");
    expect(res.tasks[0]?.dueDate).toBe("2026-01-14");
    for (const t of res.tasks) {
      if (t.startDate) expect(isWeekendIso(t.startDate)).toBe(false);
      if (t.dueDate) expect(isWeekendIso(t.dueDate)).toBe(false);
    }
    for (const m of res.milestones) {
      if (m.dueDate) expect(isWeekendIso(m.dueDate)).toBe(false);
    }
  });

  it("drops non-member assignees and excluded dependencies in buildProjectStructureFromTemplate", () => {
    const result = buildProjectStructureFromTemplate({
      payload: SAMPLE_PAYLOAD,
      includedTaskListKeys: ["list_1"],
      includedTaskKeys: ["task_1", "task_2"],
      includedMilestoneKeys: ["ms_1"],
      includeDependencies: true,
      dateOptions: { mode: "keep" },
      assignmentMode: "preserve",
      validMemberIds: new Set([USER_IN_WS]),
    });

    expect(result.tasks.find((t) => t.key === "task_1")?.assigneeId).toBe(USER_IN_WS);
    expect(result.tasks.find((t) => t.key === "task_2")?.assigneeId).toBeNull();
    // Dependency targeting excluded task_3 must be dropped
    expect(result.dependencies).toEqual([{ predecessorKey: "task_1", successorKey: "task_2" }]);
  });

  it("normalizes legacy Migration 8 task_definitions arrays cleanly", () => {
    const normalized = normalizeTemplatePayload(null, [
      { title: "Legacy task", description: "Old format", status: "todo", priority: "high" },
    ]);
    expect(normalized.tasks).toHaveLength(1);
    expect(normalized.tasks[0]?.title).toBe("Legacy task");
    expect(normalized.tasks[0]?.priority).toBe("high");
  });
});
