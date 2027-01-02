import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCalendarEventAction,
  deleteCalendarEventAction,
  rescheduleCalendarItemAction,
} from "@/features/planning/calendar-actions";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const EVENT_ID = "33333333-3333-4333-8333-333333333333";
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

describe("calendar event server action authorization boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  });

  it("blocks viewer from creating or rescheduling calendar events", async () => {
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
      throw new Error(`Unexpected table ${table}`);
    });

    const createRes = await createCalendarEventAction(
      { status: "idle" },
      makeForm({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        title: "Blocked",
        isAllDay: "true",
        startDate: "2026-07-01",
        endDate: "2026-07-01",
      }),
    );
    expect(createRes.status).toBe("error");
    expect(createRes.message).toMatch(/permission/i);

    const moveRes = await rescheduleCalendarItemAction({
      workspaceId: WS_ID,
      projectId: PROJECT_ID,
      kind: "task",
      itemId: EVENT_ID,
      targetDate: "2026-07-02",
    });
    expect(moveRes.ok).toBe(false);
  });

  it("blocks member from deleting another member's event", async () => {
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
      if (table === "calendar_events") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: EVENT_ID, created_by: OTHER_USER_ID },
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

    const res = await deleteCalendarEventAction(
      { status: "idle" },
      makeForm({ workspaceId: WS_ID, projectId: PROJECT_ID, eventId: EVENT_ID }),
    );
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/permission/i);
  });

  it("preserves wall-clock time across DST when rescheduling a timed event", async () => {
    let updatedPayload: Record<string, unknown> | null = null;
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
                maybeSingle: async () => ({ data: { status: "active" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "calendar_events") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: EVENT_ID,
                      created_by: USER_ID,
                      is_all_day: false,
                      start_date: "2026-03-07", // EST (UTC-5)
                      end_date: "2026-03-07",
                      start_at: "2026-03-07T14:00:00.000Z", // 09:00 EST
                      end_at: "2026-03-07T15:00:00.000Z", // 10:00 EST
                      event_timezone: "America/New_York",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
          update: (payload: Record<string, unknown>) => {
            updatedPayload = payload;
            return {
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    select: async () => ({ data: [{ id: EVENT_ID }], error: null }),
                  }),
                }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await rescheduleCalendarItemAction({
      workspaceId: WS_ID,
      projectId: PROJECT_ID,
      kind: "event",
      itemId: EVENT_ID,
      targetDate: "2026-03-09", // EDT (UTC-4)
    });

    expect(res).toEqual({ ok: true, previousDate: "2026-03-07" });
    // 09:00 EDT = 13:00Z, 10:00 EDT = 14:00Z (wall-clock preserved!)
    expect(updatedPayload).toEqual({
      start_date: "2026-03-09",
      end_date: "2026-03-09",
      start_at: "2026-03-09T13:00:00.000Z",
      end_at: "2026-03-09T14:00:00.000Z",
    });
  });

  it("blocks rescheduling inside an archived project", async () => {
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

    const res = await rescheduleCalendarItemAction({
      workspaceId: WS_ID,
      projectId: PROJECT_ID,
      kind: "milestone",
      itemId: EVENT_ID,
      targetDate: "2026-07-02",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/archived/i);
  });

  it("returns error when reschedule updates 0 rows due to RLS denial (BUG-003)", async () => {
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
                maybeSingle: async () => ({ data: { status: "active" }, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "milestones") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: EVENT_ID, due_date: "2026-07-01" },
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
                  select: async () => ({ data: [], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await rescheduleCalendarItemAction({
      workspaceId: WS_ID,
      projectId: PROJECT_ID,
      kind: "milestone",
      itemId: EVENT_ID,
      targetDate: "2026-07-05",
    });
    expect(res.ok).toBe(false);
  });

  it("blocks admin and member from rescheduling task due dates", async () => {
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
        throw new Error(`Unexpected table ${table}`);
      });

      const res = await rescheduleCalendarItemAction({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        kind: "task",
        itemId: EVENT_ID,
        targetDate: "2026-07-05",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toMatch(/owners/i);
    }
  });
});
