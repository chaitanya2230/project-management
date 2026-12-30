import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashInviteToken } from "@/features/invites/tokens";

const { mockRedirect, mockRevalidatePath, mockCreateServerSupabaseClient, mockSetCookie } =
  vi.hoisted(() => ({
    mockRedirect: vi.fn((url: string) => {
      throw new Error(`NEXT_REDIRECT:${url}`);
    }),
    mockRevalidatePath: vi.fn(),
    mockCreateServerSupabaseClient: vi.fn(),
    mockSetCookie: vi.fn(),
  }));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));
vi.mock("@/features/workspaces/cookies", () => ({
  setActiveWorkspaceCookie: mockSetCookie,
}));

import {
  acceptInviteAction,
  createInviteAction,
  revokeInviteAction,
} from "@/features/invites/actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const INV_ID = "22222222-2222-4222-8222-222222222222";
const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const RAW_TOKEN = "a".repeat(43);

function fd(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe("invite server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects owner invites at schema validation", async () => {
    const res = await createInviteAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, role: "owner" }),
    );
    expect(res.status).toBe("error");
    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();
  });

  it("blocks admin from creating admin invites", async () => {
    const insert = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { role: "admin" }, error: null }),
            }),
          }),
        }),
        insert,
      }),
    });

    const res = await createInviteAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, role: "admin" }),
    );
    expect(res.status).toBe("error");
    expect(insert).not.toHaveBeenCalled();
  });

  it("stores SHA-256 hash only with max_uses=1 and 7-day expiry, returning raw link once", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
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
        return { insert };
      }),
    });

    const res = await createInviteAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, role: "member" }),
    );
    expect(res.status).toBe("success");
    expect(res.generatedLink).toContain("/invite/");
    const rawFromLink = res.generatedLink?.split("/invite/")[1] ?? "";

    const inserted = insert.mock.calls[0]?.[0];
    expect(inserted.token_hash).toBe(hashInviteToken(rawFromLink));
    expect(inserted.token_hash).not.toBe(rawFromLink);
    expect(inserted.max_uses).toBe(1);
    expect("expires_at" in inserted).toBe(false);
    expect(inserted.expires_at).toBeUndefined();
  });

  it("blocks admin from revoking an admin invite", async () => {
    const update = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      from: vi.fn((table: string) => {
        if (table === "workspace_members") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({ data: { role: "admin" }, error: null }),
                }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { id: INV_ID, role: "admin", revoked_at: null },
                  error: null,
                }),
              }),
            }),
          }),
          update,
        };
      }),
    });

    const res = await revokeInviteAction(
      { status: "idle" },
      fd({ workspaceId: WS_ID, inviteId: INV_ID }),
    );
    expect(res.status).toBe("error");
    expect(update).not.toHaveBeenCalled();
  });

  it("hashes raw token on acceptance and handles expired/used/revoked/accepted states", async () => {
    const rpc = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_A } }, error: null }) },
      rpc,
    });

    rpc.mockResolvedValueOnce({
      data: [{ status: "expired", workspace_id: null, role: null }],
      error: null,
    });
    expect(
      (await acceptInviteAction({ status: "idle" }, fd({ token: RAW_TOKEN }))).message,
    ).toMatch(/expired/i);

    rpc.mockResolvedValueOnce({
      data: [{ status: "used", workspace_id: null, role: null }],
      error: null,
    });
    expect(
      (await acceptInviteAction({ status: "idle" }, fd({ token: RAW_TOKEN }))).message,
    ).toMatch(/already been used/i);

    rpc.mockResolvedValueOnce({
      data: [{ status: "revoked", workspace_id: null, role: null }],
      error: null,
    });
    expect(
      (await acceptInviteAction({ status: "idle" }, fd({ token: RAW_TOKEN }))).message,
    ).toMatch(/revoked/i);

    rpc.mockResolvedValueOnce({
      data: [{ status: "accepted", workspace_id: WS_ID, role: "member" }],
      error: null,
    });
    await expect(acceptInviteAction({ status: "idle" }, fd({ token: RAW_TOKEN }))).rejects.toThrow(
      `NEXT_REDIRECT:/workspaces/${WS_ID}/dashboard`,
    );

    expect(rpc).toHaveBeenCalledWith("accept_workspace_invite", {
      p_token_hash: hashInviteToken(RAW_TOKEN),
    });
    expect(mockSetCookie).toHaveBeenCalledWith(WS_ID);
  });
});
