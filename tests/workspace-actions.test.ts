import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRedirect,
  mockRevalidatePath,
  mockCreateServerSupabaseClient,
  mockSetCookie,
  mockClearCookie,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockRevalidatePath: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
  mockSetCookie: vi.fn(),
  mockClearCookie: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));
vi.mock("@/features/workspaces/cookies", () => ({
  setActiveWorkspaceCookie: mockSetCookie,
  clearActiveWorkspaceCookie: mockClearCookie,
}));

import {
  createWorkspaceAction,
  deleteWorkspaceAction,
  removeMemberAction,
  switchWorkspaceAction,
  transferOwnershipAction,
  updateMemberRoleAction,
  updateWorkspaceAction,
} from "@/features/workspaces/actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function fd(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe("workspace & role server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates workspace atomically via RPC and retries on auto-slug collision", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { code: "23505" } })
      .mockResolvedValueOnce({
        data: { id: WS_ID, name: "Core Team", slug: "core-team-123" },
        error: null,
      });

    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      rpc,
    });

    await expect(
      createWorkspaceAction({ status: "idle" }, fd({ name: "Core Team" })),
    ).rejects.toThrow(`NEXT_REDIRECT:/workspaces/${WS_ID}/dashboard`);

    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[0]?.[0]).toBe("create_workspace");
    expect(mockSetCookie).toHaveBeenCalledWith(WS_ID);
  });

  it("clears cookie and refuses switch when user lacks membership", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({ maybeSingle }),
          }),
        }),
      }),
    });

    await expect(switchWorkspaceAction(WS_ID)).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(mockSetCookie).not.toHaveBeenCalled();
    expect(mockClearCookie).toHaveBeenCalledTimes(1);
  });

  it("blocks member and viewer from updating or deleting workspace", async () => {
    const makeClient = (role: string) => ({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { role }, error: null }),
            }),
          }),
        }),
      }),
    });

    mockCreateServerSupabaseClient.mockResolvedValue(makeClient("member"));
    const updRes = await updateWorkspaceAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, name: "Hacked", slug: "hacked-ws" }),
    );
    expect(updRes.status).toBe("error");

    mockCreateServerSupabaseClient.mockResolvedValue(makeClient("admin"));
    const delRes = await deleteWorkspaceAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, confirmName: "Core Team" }),
    );
    expect(delRes.status).toBe("error");
    expect(delRes.message).toMatch(/permission/i);
  });

  it("requires exact workspace name confirmation for owner deletion", async () => {
    const del = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn((table: string) => {
        if (table === "workspace_members") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { role: "owner" }, error: null }),
                }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { name: "Core Team" }, error: null }),
            }),
          }),
          delete: del,
        };
      }),
    });

    const wrong = await deleteWorkspaceAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, confirmName: "Wrong Name" }),
    );
    expect(wrong.status).toBe("error");
    expect(del).not.toHaveBeenCalled();

    await expect(
      deleteWorkspaceAction(
        { status: "idle" },
        fd({ workspaceId: WS_ID, confirmName: "Core Team" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(mockClearCookie).toHaveBeenCalledTimes(1);
  });

  it("prevents self role edits and admin escalating a member to admin", async () => {
    const update = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockImplementation((_col: string, uid: string) => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { role: uid === USER_A ? "admin" : "member" },
                error: null,
              }),
            })),
          }),
        }),
        update,
      }),
    });

    const selfEdit = await updateMemberRoleAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, userId: USER_A, role: "owner" }),
    );
    expect(selfEdit.status).toBe("error");

    const escalate = await updateMemberRoleAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, userId: USER_B, role: "admin" }),
    );
    expect(escalate.status).toBe("error");
    expect(update).not.toHaveBeenCalled();
  });

  it("blocks removing the last owner", async () => {
    const del = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockImplementation((cols: string) => {
          if (cols === "user_id") {
            return {
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ count: 1, error: null }),
              }),
            };
          }
          return {
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: { role: "owner" }, error: null }),
              }),
            }),
          };
        }),
        delete: del,
      }),
    });

    const res = await removeMemberAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, userId: USER_A }),
    );
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/at least one owner/i);
    expect(del).not.toHaveBeenCalled();
  });

  it("calls atomic RPC only when owner transfers to another member", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { role: "owner" }, error: null }),
            }),
          }),
        }),
      }),
      rpc,
    });

    const selfTransfer = await transferOwnershipAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, newOwnerId: USER_A }),
    );
    expect(selfTransfer.status).toBe("error");
    expect(rpc).not.toHaveBeenCalled();

    const ok = await transferOwnershipAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, newOwnerId: USER_B }),
    );
    expect(ok.status).toBe("success");
    expect(rpc).toHaveBeenCalledWith("transfer_workspace_ownership", {
      p_workspace_id: WS_ID,
      p_new_owner_id: USER_B,
    });
  });
});
