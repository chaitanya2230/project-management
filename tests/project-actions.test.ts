import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createProjectAction,
  deleteProjectAction,
  setProjectStatusAction,
  updateProjectAction,
} from "@/features/projects/actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => mockRedirect(url) }));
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

describe("project server actions authorization boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  });

  it("blocks viewer from creating a project", async () => {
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

    const result = await createProjectAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, name: "Blocked Project" }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("blocks member from editing another member's project", async () => {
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
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROJECT_ID, created_by: OTHER_USER_ID },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await updateProjectAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, name: "Hijack" }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("blocks member from deleting even their own project", async () => {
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
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await deleteProjectAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, confirmName: "My Project" }),
    );
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/permission/i);
  });

  it("allows creator member to archive their own project", async () => {
    const updateEq2 = vi.fn().mockResolvedValue({ error: null });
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
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROJECT_ID, created_by: USER_ID },
                  error: null,
                }),
              }),
            }),
          }),
          update: () => ({
            eq: () => ({
              eq: updateEq2,
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await setProjectStatusAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, status: "archived" }),
    );
    expect(result.status).toBe("success");
    expect(result.message).toMatch(/archived/i);
    expect(updateEq2).toHaveBeenCalledTimes(1);
  });

  it("requires exact project name confirmation for admin delete", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "admin" }, error: null }),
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
                  data: { id: PROJECT_ID, name: "Launch Plan" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const result = await deleteProjectAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, confirmName: "Wrong Name" }),
    );
    expect(result.status).toBe("error");
    expect(result.fieldErrors?.confirmName).toBeDefined();
  });
});
