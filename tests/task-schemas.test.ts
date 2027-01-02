import { describe, expect, it } from "vitest";
import { createTaskSchema, parseTaskFilters, updateTaskSchema } from "@/features/tasks/schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const TASK_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "44444444-4444-4444-8444-444444444444";

describe("task schemas & URL filter parser", () => {
  it("normalizes optional blank fields to null", () => {
    const parsed = createTaskSchema.safeParse({
      workspaceId: WS_ID,
      projectId: PROJECT_ID,
      title: "  Write tests  ",
      description: "   ",
      assigneeId: "",
      dueDate: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.title).toBe("Write tests");
      expect(parsed.data.description).toBeNull();
      expect(parsed.data.assigneeId).toBeNull();
      expect(parsed.data.dueDate).toBeNull();
      expect(parsed.data.status).toBe("todo");
      expect(parsed.data.priority).toBe("medium");
    }
  });

  it("rejects invalid dates, statuses, and non-UUID assignee IDs", () => {
    expect(
      createTaskSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Bad date",
        dueDate: "30/12/2026",
      }).success,
    ).toBe(false);

    expect(
      updateTaskSchema.safeParse({
        workspaceId: WS_ID,
        taskId: TASK_ID,
        title: "Bad status",
        status: "blocked",
        priority: "high",
      }).success,
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Bad assignee",
        assigneeId: "not-a-uuid",
      }).success,
    ).toBe(false);
  });

  it("sanitizes invalid URL filter values safely", () => {
    const filters = parseTaskFilters({
      status: "invalid",
      priority: "urgent",
      assignee: "not-a-uuid",
      due: "overdue",
      project: "bad-id",
      sort: "drop_table",
      view: "board",
      page: "-5",
    });

    expect(filters).toEqual({
      status: "all",
      priority: "urgent",
      assignee: "all",
      due: "overdue",
      projectId: "all",
      sort: "created_desc",
      view: "board",
      page: 1,
    });
  });

  it("accepts valid UUID assignee and project filters", () => {
    const filters = parseTaskFilters({
      assignee: USER_ID,
      project: PROJECT_ID,
      page: "3",
    });
    expect(filters.assignee).toBe(USER_ID);
    expect(filters.projectId).toBe(PROJECT_ID);
    expect(filters.page).toBe(3);
  });

  it("rejects startDate after dueDate on create and update", () => {
    expect(
      createTaskSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Invalid range",
        startDate: "2027-03-10",
        dueDate: "2027-03-01",
      }).success,
    ).toBe(false);

    expect(
      updateTaskSchema.safeParse({
        workspaceId: WS_ID,
        taskId: TASK_ID,
        title: "Invalid range",
        status: "todo",
        startDate: "2027-03-10",
        dueDate: "2027-03-01",
      }).success,
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Valid range",
        startDate: "2027-03-01",
        dueDate: "2027-03-10",
      }).success,
    ).toBe(true);
  });
});
