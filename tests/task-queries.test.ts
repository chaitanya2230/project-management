import { describe, expect, it, vi } from "vitest";
import { listTasksForBoard, listWorkspaceTasks } from "@/features/tasks/queries";
import { parseTaskFilters } from "@/features/tasks/schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";

type OrderCall = [string, { ascending?: boolean; nullsFirst?: boolean } | undefined];

function makeSupabaseSpy(orderCalls: OrderCall[]) {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  builder.select = vi.fn(chain);
  builder.eq = vi.fn(chain);
  builder.is = vi.fn(chain);
  builder.lt = vi.fn(chain);
  builder.gt = vi.fn(chain);
  builder.neq = vi.fn(chain);
  builder.order = vi.fn((col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) => {
    orderCalls.push([col, opts]);
    return builder;
  });
  builder.range = vi.fn(async () => ({ data: [], count: 0, error: null }));
  builder.limit = vi.fn(async () => ({ data: [], count: 0, error: null }));
  return {
    from: vi.fn(() => builder),
  };
}

let mockOrderCalls: OrderCall[] = [];

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => makeSupabaseSpy(mockOrderCalls),
}));

describe("task queries deterministic ordering (prevents MVCC row reshuffle on update)", () => {
  it("always appends id ASC tie-breaker for every listWorkspaceTasks sort mode", async () => {
    for (const sort of ["created_desc", "due_asc", "title_asc", "priority_desc"] as const) {
      mockOrderCalls = [];
      await listWorkspaceTasks(WS_ID, parseTaskFilters({ sort }));
      expect(mockOrderCalls.at(-1)).toEqual(["id", { ascending: true }]);
    }
  });

  it("always appends id ASC tie-breaker for listTasksForBoard", async () => {
    mockOrderCalls = [];
    await listTasksForBoard(WS_ID);
    expect(mockOrderCalls).toEqual([
      ["position", { ascending: true }],
      ["created_at", { ascending: false }],
      ["id", { ascending: true }],
    ]);
  });
});
