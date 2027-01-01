import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDiscussionAction,
  createDiscussionReplyAction,
  deleteDiscussionAction,
  deleteDiscussionReplyAction,
  setDiscussionListArchivedAction,
  updateDiscussionAction,
  updateDiscussionReplyAction,
} from "@/features/discussions/actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const DISC_ID = "33333333-3333-4333-8333-333333333333";
const REPLY_ID = "44444444-4444-4444-8444-444444444444";
const USER_ID = "55555555-5555-4555-8555-555555555555";
const OTHER_USER_ID = "66666666-6666-4666-8666-666666666666";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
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

describe("discussion server action authorization boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  });

  it("blocks viewer from creating discussions or posting replies", async () => {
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

    const dRes = await createDiscussionAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, title: "Hello", body: "World" }),
    );
    expect(dRes.status).toBe("error");
    expect(dRes.message).toMatch(/permission/i);

    const rRes = await createDiscussionReplyAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, discussionId: DISC_ID, body: "Hi" }),
    );
    expect(rRes.status).toBe("error");
    expect(rRes.message).toMatch(/permission/i);
  });

  it("blocks admin from deleting another author's private discussion", async () => {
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
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { status: "active" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "discussions") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: DISC_ID, author_id: OTHER_USER_ID, is_private: true },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await deleteDiscussionAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, discussionId: DISC_ID }),
    );
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/permission/i);
  });

  it("blocks admin from changing another author's discussion privacy", async () => {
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
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { status: "active" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "discussions") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: DISC_ID, author_id: OTHER_USER_ID, is_private: false },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await updateDiscussionAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        discussionId: DISC_ID,
        title: "Edited",
        body: "Body",
        isPrivate: "true",
      }),
    );
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/privacy/i);
  });

  it("blocks users from editing another user's reply", async () => {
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
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { status: "active" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "discussion_replies") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: { id: REPLY_ID, author_id: OTHER_USER_ID },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await updateDiscussionReplyAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        discussionId: DISC_ID,
        replyId: REPLY_ID,
        body: "Tampered",
      }),
    );
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/permission/i);
  });

  it("blocks creating discussions in an archived project", async () => {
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
                maybeSingle: async () => ({ data: { status: "archived" }, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await createDiscussionAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, title: "Late", body: "Nope" }),
    );
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/archived/i);
  });

  it("blocks editing, archiving lists, and mutating replies in an archived project", async () => {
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
                maybeSingle: async () => ({ data: { status: "archived" }, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const listRes = await setDiscussionListArchivedAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        listId: DISC_ID,
        archived: "true",
      }),
    );
    expect(listRes.status).toBe("error");
    expect(listRes.message).toMatch(/archived/i);

    const updDisc = await updateDiscussionAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        discussionId: DISC_ID,
        title: "Updated",
        body: "Body",
      }),
    );
    expect(updDisc.status).toBe("error");
    expect(updDisc.message).toMatch(/archived/i);

    const updReply = await updateDiscussionReplyAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        discussionId: DISC_ID,
        replyId: REPLY_ID,
        body: "Edited",
      }),
    );
    expect(updReply.status).toBe("error");
    expect(updReply.message).toMatch(/archived/i);

    const delReply = await deleteDiscussionReplyAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        discussionId: DISC_ID,
        replyId: REPLY_ID,
      }),
    );
    expect(delReply.status).toBe("error");
    expect(delReply.message).toMatch(/archived/i);
  });

  it("surfaces errors when syncing private discussion participants fails", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "workspace_members") {
        return {
          select: (cols: string) => {
            if (cols === "role") {
              return {
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({ data: { role: "owner" }, error: null }),
                  }),
                }),
              };
            }
            return {
              eq: () => ({
                in: async () => ({ data: [{ user_id: OTHER_USER_ID }], error: null }),
              }),
            };
          },
        };
      }
      if (table === "projects") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { status: "active" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "discussions") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: DISC_ID, author_id: USER_ID, is_private: true },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
          update: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  select: async () => ({ data: [{ id: DISC_ID }], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "discussion_members") {
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({ data: [], error: null }),
            }),
          }),
          insert: async () => ({ error: { code: "42501", message: "denied" } }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const fd = makeForm({
      workspaceId: WS_ID,
      projectId: PROJECT_ID,
      discussionId: DISC_ID,
      title: "Private",
      body: "Secret",
      isPrivate: "true",
    });
    fd.append("participantIds", OTHER_USER_ID);

    const res = await updateDiscussionAction({ status: "idle" }, fd);
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/participants could not be added/i);
  });
});
