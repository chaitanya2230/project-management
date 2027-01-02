import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createTaskAction,
  deleteTaskAction,
  moveTaskAction,
  updateTaskAction,
  updateTaskOwnerFieldsAction,
} from "@/features/tasks/actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const TASK_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_USER_ID = "55555555-5555-4555-8555-555555555555";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  }),
}));

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe("task server actions authorization boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  });

  it("blocks viewer from creating or moving a task", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "viewer" }, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const createRes = await createTaskAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, title: "Nope" }),
    );
    expect(createRes.status).toBe("error");
    expect(createRes.message).toMatch(/permission/i);

    const moveRes = await moveTaskAction({
      workspaceId: WS_ID,
      taskId: TASK_ID,
      status: "done",
    });
    expect(moveRes.status).toBe("error");
    expect(moveRes.message).toMatch(/permission/i);
  });

  it("blocks creating tasks inside an archived project", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "owner" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROJECT_ID, status: "archived" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await createTaskAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, title: "Blocked" }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/archived/i);
  });

  it("blocks assigning a task to a non-member of the workspace", async () => {
    let memberCalls = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        memberCalls += 1;
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () =>
                  memberCalls === 1
                    ? { data: { role: "owner" }, error: null }
                    : { data: null, error: null },
              }),
            }),
          }),
        };
      }
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROJECT_ID, status: "active" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await createTaskAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Invalid Assignee",
        assigneeId: OTHER_USER_ID,
      }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/not a member/i);
  });

  it("blocks member from deleting another member's task", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "member" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "tasks") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TASK_ID,
                    project_id: PROJECT_ID,
                    created_by: OTHER_USER_ID,
                    projects: { status: "active" },
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await deleteTaskAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, taskId: TASK_ID }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("returns error when moveTaskAction updates 0 rows due to RLS denial (BUG-003)", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "member" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "tasks") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TASK_ID,
                    project_id: PROJECT_ID,
                    projects: { status: "active" },
                  },
                  error: null,
                }),
              }),
            }),
          }),
          update: () => ({
            eq: () => ({
              eq: () => ({
                select: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await moveTaskAction({
      workspaceId: WS_ID,
      taskId: TASK_ID,
      status: "done",
      position: 1000,
    });
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("blocks admin and member from setting owner-only fields during task creation", async () => {
    for (const role of ["admin", "member"] as const) {
      mockFrom.mockImplementation((table: string) => {
        if (table === "workspace_members") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: { role }, error: null }) }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      });

      const res = await createTaskAction(
        { status: "idle" },
        makeForm({
          workspaceId: WS_ID,
          projectId: PROJECT_ID,
          title: "Task",
          priority: "high",
        }),
      );
      expect(res.status).toBe("error");
      expect(res.message).toMatch(/owners/i);
    }
  });

  it("blocks admin from changing priority/assignee/due date in updateTaskAction, but allows status/title edits when omitted", async () => {
    let capturedPatch: Record<string, unknown> | null = null;
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "admin" }, error: null }) }),
            }),
          }),
        };
      }
      if (table === "tasks") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TASK_ID,
                    project_id: PROJECT_ID,
                    priority: "medium",
                    assignee_id: null,
                    due_date: "2027-02-01",
                    projects: { status: "active" },
                  },
                  error: null,
                }),
              }),
            }),
          }),
          update: (patch: Record<string, unknown>) => {
            capturedPatch = patch;
            return {
              eq: () => ({
                eq: () => ({
                  select: async () => ({ data: [{ id: TASK_ID }], error: null }),
                }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const blocked = await updateTaskAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        taskId: TASK_ID,
        title: "Task",
        status: "in_progress",
        priority: "urgent",
      }),
    );
    expect(blocked.status).toBe("error");
    expect(blocked.message).toMatch(/owners/i);
    expect(capturedPatch).toBeNull();

    const allowed = await updateTaskAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        taskId: TASK_ID,
        title: "Updated Task",
        status: "in_progress",
      }),
    );
    expect(allowed.status).toBe("success");
    expect(capturedPatch).toEqual({
      title: "Updated Task",
      description: null,
      status: "in_progress",
    });
  });

  it("enforces owner-only inline updates in updateTaskOwnerFieldsAction", async () => {
    for (const role of ["admin", "member", "viewer"] as const) {
      mockFrom.mockImplementation((table: string) => {
        if (table === "workspace_members") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: { role }, error: null }) }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      });

      const res = await updateTaskOwnerFieldsAction({
        workspaceId: WS_ID,
        taskId: TASK_ID,
        priority: "high",
      });
      expect(res.status).toBe("error");
      expect(res.message).toMatch(/owners/i);
    }

    let capturedPatch: Record<string, unknown> | null = null;
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "owner", user_id: OTHER_USER_ID }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "tasks") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: TASK_ID, project_id: PROJECT_ID, projects: { status: "active" } },
                  error: null,
                }),
              }),
            }),
          }),
          update: (patch: Record<string, unknown>) => {
            capturedPatch = patch;
            return {
              eq: () => ({
                eq: () => ({
                  select: async () => ({ data: [{ id: TASK_ID }], error: null }),
                }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const ok = await updateTaskOwnerFieldsAction({
      workspaceId: WS_ID,
      taskId: TASK_ID,
      priority: "urgent",
      assigneeId: OTHER_USER_ID,
      dueDate: "2027-03-10",
    });
    expect(ok.status).toBe("success");
    expect(capturedPatch).toEqual({
      priority: "urgent",
      assignee_id: OTHER_USER_ID,
      due_date: "2027-03-10",
    });
  });

  it("blocks admin/member from setting startDate and rejects invalid date range for owner", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "admin" }, error: null }) }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const blocked = await createTaskAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "With start",
        startDate: "2027-03-01",
      }),
    );
    expect(blocked.status).toBe("error");
    expect(blocked.message).toMatch(/owners/i);

    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "owner" }, error: null }) }),
            }),
          }),
        };
      }
      if (table === "tasks") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TASK_ID,
                    project_id: PROJECT_ID,
                    start_date: null,
                    due_date: "2027-03-05",
                    projects: { status: "active" },
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const invalidRange = await updateTaskOwnerFieldsAction({
      workspaceId: WS_ID,
      taskId: TASK_ID,
      startDate: "2027-03-10",
    });
    expect(invalidRange.status).toBe("error");
    expect(invalidRange.message).toMatch(/before start date/i);
  });
});
