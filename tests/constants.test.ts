import { describe, expect, it } from "vitest";
import {
  APP_NAME,
  INVITE_RULES,
  PRIMARY_NAV_ITEMS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  WORKSPACE_ROLES,
} from "@/lib/constants";

describe("TeamBoard Phase 0 locked constants", () => {
  it("uses TeamBoard working name", () => {
    expect(APP_NAME).toBe("TeamBoard");
  });

  it("defines the 4 workspace roles", () => {
    expect(WORKSPACE_ROLES).toEqual(["owner", "admin", "member", "viewer"]);
  });

  it("defines the 3 MVP task statuses and 4 priorities", () => {
    expect(TASK_STATUSES).toEqual(["todo", "in_progress", "done"]);
    expect(TASK_PRIORITIES).toEqual(["low", "medium", "high", "urgent"]);
  });

  it("enforces single-use, 7-day invites without owner role", () => {
    expect(INVITE_RULES.maxUses).toBe(1);
    expect(INVITE_RULES.expiresInDays).toBe(7);
    expect(INVITE_RULES.allowedRoles).not.toContain("owner");
  });

  it("keeps Calendar out of MVP primary navigation", () => {
    const labels = PRIMARY_NAV_ITEMS.map((item) => item.label);
    expect(labels).toEqual(["Dashboard", "Projects", "Tasks", "Team", "Settings"]);
    expect(labels).not.toContain("Calendar");
  });
});
