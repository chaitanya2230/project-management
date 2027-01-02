import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createBlankTemplateAction,
  createProjectFromTemplateAction,
  createTemplateFromProjectAction,
  deleteTemplateAction,
  duplicateTemplateAction,
  updateTemplateAction,
} from "@/features/templates/actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const TPL_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const IDEMPOTENCY_KEY = "55555555-5555-4555-8555-555555555555";
const NEW_PROJECT_ID = "66666666-6666-4666-8666-666666666666";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => mockRedirect(url) }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
    rpc: mockRpc,
  }),
}));

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe("template server action authorization boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  });

  it("blocks viewer from creating a template", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "viewer" }, error: null }) }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await createBlankTemplateAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, name: "Blocked" }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("blocks admin from flipping another creator's workspace template to private", async () => {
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
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: TPL_ID, created_by: OTHER_USER_ID, visibility: "workspace" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await updateTemplateAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        templateId: TPL_ID,
        name: "Renamed",
        category: "General",
        visibility: "private",
      }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/creator/i);
  });

  it("blocks member from deleting another user's workspace template", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "member" }, error: null }) }),
            }),
          }),
        };
      }
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: TPL_ID, created_by: OTHER_USER_ID, visibility: "workspace" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await deleteTemplateAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, templateId: TPL_ID }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("blocks using an archived template to create a project", async () => {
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
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              or: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TPL_ID,
                    workspace_id: WS_ID,
                    is_system: false,
                    visibility: "workspace",
                    created_by: USER_ID,
                    archived_at: "2026-01-01T00:00:00Z",
                    task_definitions: [],
                    template_payload: {},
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

    const result = await createProjectFromTemplateAction({
      workspaceId: WS_ID,
      templateId: TPL_ID,
      idempotencyKey: IDEMPOTENCY_KEY,
      projectName: "From Archived",
    });
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/archived/i);
  });

  it("invokes atomic create_project_from_template RPC with sanitized assignees and redirects", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: (cols: string) => {
            if (cols === "role") {
              return {
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({ data: { role: "member" }, error: null }),
                  }),
                }),
              };
            }
            return {
              eq: () => ({
                limit: async () => ({ data: [{ user_id: USER_ID }], error: null }),
              }),
            };
          },
        };
      }
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              or: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TPL_ID,
                    workspace_id: WS_ID,
                    is_system: false,
                    visibility: "workspace",
                    created_by: OTHER_USER_ID,
                    archived_at: null,
                    task_definitions: [],
                    template_payload: {
                      version: 1,
                      projectDescription: "Desc",
                      enabledModules: {
                        tasks: true,
                        kanban: true,
                        calendar: true,
                        discussions: true,
                      },
                      taskLists: [],
                      milestones: [],
                      dependencies: [],
                      tasks: [
                        {
                          key: "t1",
                          title: "Task 1",
                          assigneeId: OTHER_USER_ID, // not in destination workspace mock
                        },
                      ],
                    },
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

    mockRpc.mockResolvedValue({
      data: [{ project_id: NEW_PROJECT_ID, already_created: false }],
      error: null,
    });

    await expect(
      createProjectFromTemplateAction({
        workspaceId: WS_ID,
        templateId: TPL_ID,
        idempotencyKey: IDEMPOTENCY_KEY,
        projectName: "Fresh Launch",
        includedTaskKeys: ["t1"],
        assignmentMode: "preserve",
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/workspaces/${WS_ID}/projects/${NEW_PROJECT_ID}`);

    expect(mockRpc).toHaveBeenCalledWith(
      "create_project_from_template",
      expect.objectContaining({
        p_idempotency_key: IDEMPOTENCY_KEY,
        p_tasks: expect.arrayContaining([expect.objectContaining({ key: "t1", assigneeId: null })]),
      }),
    );
  });

  it("treats omitted checkbox inputs as false in createTemplateFromProjectAction (BUG-002)", async () => {
    const requestedTables: string[] = [];
    let insertedPayload: Record<string, unknown> | null = null;

    mockFrom.mockImplementation((table: string) => {
      requestedTables.push(table);
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "owner" }, error: null }) }),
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
                  data: {
                    id: NEW_PROJECT_ID,
                    description: "Project desc",
                    color: "#0f6e6e",
                    enabled_modules: {
                      tasks: true,
                      kanban: true,
                      calendar: true,
                      discussions: true,
                    },
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "task_lists") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({ data: [], error: null }),
                }),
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
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "77777777-7777-4777-8777-777777777777",
                        list_id: null,
                        milestone_id: null,
                        parent_task_id: null,
                        title: "Dated task",
                        description: null,
                        status: "todo",
                        priority: "medium",
                        position: 1000,
                        start_date: "2027-02-01",
                        due_date: "2027-02-05",
                        assignee_id: USER_ID,
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "project_templates") {
        return {
          insert: (row: { template_payload: Record<string, unknown> }) => {
            insertedPayload = row.template_payload;
            return {
              select: () => ({
                single: async () => ({ data: { id: TPL_ID }, error: null }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    // Notice includeDates, includeMilestones, includeDependencies, includeAssignees are ALL omitted (unchecked)
    const res = await createTemplateFromProjectAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: NEW_PROJECT_ID,
        name: "No Dates Blueprint",
      }),
    );

    expect(res.status).toBe("success");
    expect(requestedTables).not.toContain("milestones");
    expect(requestedTables).not.toContain("task_dependencies");
    expect(insertedPayload).toMatchObject({
      milestones: [],
      dependencies: [],
      tasks: [
        expect.objectContaining({
          title: "Dated task",
          startDate: null,
          dueDate: null,
          assigneeId: null,
        }),
      ],
    });
  });

  it("fails instead of creating an empty template when a snapshot sub-query errors (BUG-003)", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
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
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: NEW_PROJECT_ID,
                    description: null,
                    color: null,
                    enabled_modules: {},
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "task_lists" || table === "tasks") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () =>
                    table === "tasks"
                      ? { data: null, error: { code: "42501" } }
                      : { data: [], error: null },
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await createTemplateFromProjectAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: NEW_PROJECT_ID,
        name: "Broken Snapshot",
      }),
    );

    expect(res.status).toBe("error");
    expect(res.message).toMatch(/could not read project structure/i);
    errSpy.mockRestore();
  });

  it("maps circular dependency RPC errors to an actionable message (BUG-009)", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: (cols: string) =>
            cols === "role"
              ? {
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: async () => ({ data: { role: "owner" }, error: null }),
                    }),
                  }),
                }
              : {
                  eq: () => ({
                    limit: async () => ({ data: [{ user_id: USER_ID }], error: null }),
                  }),
                },
        };
      }
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              or: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TPL_ID,
                    workspace_id: WS_ID,
                    is_system: false,
                    visibility: "workspace",
                    created_by: USER_ID,
                    archived_at: null,
                    task_definitions: [],
                    template_payload: {
                      version: 1,
                      projectDescription: null,
                      enabledModules: {
                        tasks: true,
                        kanban: true,
                        calendar: true,
                        discussions: true,
                      },
                      taskLists: [],
                      milestones: [],
                      dependencies: [],
                      tasks: [],
                    },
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

    mockRpc.mockResolvedValue({ data: null, error: { code: "23514", message: "cycle" } });

    const res = await createProjectFromTemplateAction({
      workspaceId: WS_ID,
      templateId: TPL_ID,
      idempotencyKey: IDEMPOTENCY_KEY,
      projectName: "Cyclic",
    });
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/circular/i);
    errSpy.mockRestore();
  });

  it("blocks owner from editing or deleting a built-in system template (Milestone 2)", async () => {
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
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: TPL_ID, created_by: null, visibility: "workspace", is_system: true },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const editRes = await updateTemplateAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        templateId: TPL_ID,
        name: "Hacked",
        category: "General",
        visibility: "workspace",
      }),
    );
    expect(editRes.status).toBe("error");
    expect(editRes.message).toMatch(/permission/i);

    const delRes = await deleteTemplateAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, templateId: TPL_ID }),
    );
    expect(delRes.status).toBe("error");
    expect(delRes.message).toMatch(/permission/i);
  });

  it("allows duplicating a built-in catalog template into the workspace as a custom copy", async () => {
    let insertedRow: Record<string, unknown> | null = null;
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "member" }, error: null }) }),
            }),
          }),
        };
      }
      if (table === "project_templates") {
        return {
          insert: (row: Record<string, unknown>) => {
            insertedRow = row;
            return {
              select: () => ({
                single: async () => ({ data: { id: TPL_ID }, error: null }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await duplicateTemplateAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        templateId: "builtin:general-project-management",
      }),
    );
    expect(res.status).toBe("success");
    expect(insertedRow).toMatchObject({
      workspace_id: WS_ID,
      name: "General Project Management (Copy)",
      category: "General Management",
      visibility: "workspace",
      created_by: USER_ID,
    });
  });

  it("creates a project from a global system template with shifted relative offsets and no auto-assignment (Milestone 3)", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: (cols: string) =>
            cols === "role"
              ? {
                  eq: () => ({
                    eq: () => ({
                      maybeSingle: async () => ({ data: { role: "member" }, error: null }),
                    }),
                  }),
                }
              : {
                  eq: () => ({
                    limit: async () => ({ data: [{ user_id: USER_ID }], error: null }),
                  }),
                },
        };
      }
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              or: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: TPL_ID,
                    workspace_id: null,
                    is_system: true,
                    visibility: "workspace",
                    created_by: null,
                    archived_at: null,
                    task_definitions: [],
                    template_payload: {
                      version: 1,
                      projectDescription: "Global blueprint",
                      enabledModules: {
                        tasks: true,
                        kanban: true,
                        calendar: true,
                        discussions: true,
                      },
                      taskLists: [{ key: "l1", name: "Phase 1", description: null, position: 1000 }],
                      milestones: [
                        { key: "m1", title: "Gate 1", description: null, dueOffsetDays: 5 },
                      ],
                      dependencies: [],
                      tasks: [
                        {
                          key: "t1",
                          listKey: "l1",
                          milestoneKey: "m1",
                          parentKey: null,
                          title: "Offset Task",
                          startOffsetDays: 3,
                          dueOffsetDays: 5,
                          assigneeId: null,
                        },
                      ],
                    },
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

    mockRpc.mockResolvedValue({
      data: [{ project_id: NEW_PROJECT_ID, already_created: false }],
      error: null,
    });

    await expect(
      createProjectFromTemplateAction({
        workspaceId: WS_ID,
        templateId: TPL_ID,
        idempotencyKey: IDEMPOTENCY_KEY,
        projectName: "Q1 Initiative",
        includedTaskListKeys: ["l1"],
        includedTaskKeys: ["t1"],
        includedMilestoneKeys: ["m1"],
        dateMode: "shift",
        newStartDate: "2027-01-10",
        skipWeekends: false,
        assignmentMode: "clear",
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/workspaces/${WS_ID}/projects/${NEW_PROJECT_ID}`);

    expect(mockRpc).toHaveBeenCalledWith(
      "create_project_from_template",
      expect.objectContaining({
        p_workspace_id: WS_ID,
        p_template_id: TPL_ID,
        p_tasks: expect.arrayContaining([
          expect.objectContaining({
            key: "t1",
            startDate: "2027-01-13",
            dueDate: "2027-01-15",
            assigneeId: null,
          }),
        ]),
        p_milestones: expect.arrayContaining([
          expect.objectContaining({ key: "m1", dueDate: "2027-01-15" }),
        ]),
      }),
    );
  });

  it("blocks viewer from using a global system template and falls back cleanly on 42703 for custom template edits", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "viewer" }, error: null }) }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const viewerRes = await createProjectFromTemplateAction({
      workspaceId: WS_ID,
      templateId: TPL_ID,
      idempotencyKey: IDEMPOTENCY_KEY,
      projectName: "Viewer Blocked",
    });
    expect(viewerRes.status).toBe("error");
    expect(viewerRes.message).toMatch(/permission/i);

    let selectCount = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { role: "member" }, error: null }) }),
            }),
          }),
        };
      }
      if (table === "project_templates") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => {
                  selectCount += 1;
                  if (selectCount === 1) {
                    return { data: null, error: { code: "42703" } };
                  }
                  return {
                    data: { id: TPL_ID, created_by: OTHER_USER_ID, visibility: "workspace" },
                    error: null,
                  };
                },
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const memberEditRes = await updateTemplateAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        templateId: TPL_ID,
        name: "Unauthorized Edit",
        category: "General",
        visibility: "workspace",
      }),
    );
    expect(selectCount).toBe(2);
    expect(memberEditRes.status).toBe("error");
    expect(memberEditRes.message).toMatch(/permission/i);
  });
});
