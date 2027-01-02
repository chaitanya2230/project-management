import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDiscussionDetail } from "@/features/discussions/queries";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const DISC_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "44444444-4444-4444-8444-444444444444";
const MEMBER_ID = "55555555-5555-4555-8555-555555555555";

const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    from: mockFrom,
  }),
}));

describe("discussion queries regression checks (BUG-001)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disambiguates discussion_members -> profiles FK to avoid PGRST201", async () => {
    let capturedMembersSelect = "";
    mockFrom.mockImplementation((table: string) => {
      if (table === "discussions") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: DISC_ID,
                      workspace_id: WS_ID,
                      project_id: PROJECT_ID,
                      list_id: null,
                      title: "Private Thread",
                      body: "Body",
                      author_id: USER_ID,
                      is_pinned: false,
                      is_private: true,
                      archived_at: null,
                      reply_count: 0,
                      last_activity_at: "2027-01-01T00:00:00Z",
                      created_at: "2027-01-01T00:00:00Z",
                      updated_at: "2027-01-01T00:00:00Z",
                      profiles: { display_name: "Author" },
                    },
                    error: null,
                  }),
                }),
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
                  order: () => ({
                    limit: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "discussion_members") {
        return {
          select: (cols: string) => {
            capturedMembersSelect = cols;
            return {
              eq: () => ({
                eq: () => ({
                  limit: async () => ({
                    data: [{ user_id: MEMBER_ID, profiles: { display_name: "Alice" } }],
                    error: null,
                  }),
                }),
              }),
            };
          },
        };
      }
      if (table === "discussion_lists") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  order: () => ({
                    limit: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "discussion_reads") {
        return {
          update: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  select: async () => ({ data: [{ discussion_id: DISC_ID }], error: null }),
                }),
              }),
            }),
          }),
          insert: async () => ({ error: null }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const detail = await getDiscussionDetail(WS_ID, PROJECT_ID, DISC_ID, USER_ID);
    expect(capturedMembersSelect).toContain("profiles!discussion_members_user_id_fkey");
    expect(detail?.participantsLoadFailed).toBe(false);
    expect(detail?.repliesLoadFailed).toBe(false);
    expect(detail?.participants).toEqual([{ userId: MEMBER_ID, displayName: "Alice" }]);
    expect(detail?.participantIds).toEqual([MEMBER_ID]);
  });

  it("sets participantsLoadFailed and repliesLoadFailed flags instead of masking errors", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFrom.mockImplementation((table: string) => {
      if (table === "discussions") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: DISC_ID,
                      workspace_id: WS_ID,
                      project_id: PROJECT_ID,
                      list_id: null,
                      title: "Private Thread",
                      body: "Body",
                      author_id: USER_ID,
                      is_pinned: false,
                      is_private: true,
                      archived_at: null,
                      reply_count: 1,
                      last_activity_at: "2027-01-01T00:00:00Z",
                      created_at: "2027-01-01T00:00:00Z",
                      updated_at: "2027-01-01T00:00:00Z",
                      profiles: { display_name: "Author" },
                    },
                    error: null,
                  }),
                }),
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
                  order: () => ({
                    limit: async () => ({ data: null, error: { code: "50000" } }),
                  }),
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
              eq: () => ({
                limit: async () => ({ data: null, error: { code: "PGRST201" } }),
              }),
            }),
          }),
        };
      }
      if (table === "discussion_lists") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  order: () => ({
                    limit: async () => ({ data: [], error: null }),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "discussion_reads") {
        return {
          update: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  select: async () => ({ data: [{ discussion_id: DISC_ID }], error: null }),
                }),
              }),
            }),
          }),
          insert: async () => ({ error: null }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const detail = await getDiscussionDetail(WS_ID, PROJECT_ID, DISC_ID, USER_ID);
    expect(detail?.participantsLoadFailed).toBe(true);
    expect(detail?.repliesLoadFailed).toBe(true);
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
