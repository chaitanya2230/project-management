import { describe, expect, it } from "vitest";
import {
  canCreateTask,
  canDeleteTask,
  canEditTask,
  canManageTaskPlanning,
} from "@/lib/auth/permissions";

describe("task role permissions", () => {
  it("allows owner, admin, and member to create and edit tasks; blocks viewer", () => {
    expect(canCreateTask("owner")).toBe(true);
    expect(canCreateTask("admin")).toBe(true);
    expect(canCreateTask("member")).toBe(true);
    expect(canCreateTask("viewer")).toBe(false);

    expect(canEditTask("owner")).toBe(true);
    expect(canEditTask("admin")).toBe(true);
    expect(canEditTask("member")).toBe(true);
    expect(canEditTask("viewer")).toBe(false);
  });

  it("restricts task planning fields (assignee, priority, due date) strictly to owners", () => {
    expect(canManageTaskPlanning("owner")).toBe(true);
    expect(canManageTaskPlanning("admin")).toBe(false);
    expect(canManageTaskPlanning("member")).toBe(false);
    expect(canManageTaskPlanning("viewer")).toBe(false);
  });

  it("allows owner and admin to delete any task; member only own created; viewer never", () => {
    expect(canDeleteTask({ actorRole: "owner", actorUserId: "u1", taskCreatedBy: "u2" })).toBe(
      true,
    );
    expect(canDeleteTask({ actorRole: "admin", actorUserId: "u1", taskCreatedBy: null })).toBe(
      true,
    );
    expect(canDeleteTask({ actorRole: "member", actorUserId: "u1", taskCreatedBy: "u1" })).toBe(
      true,
    );
    expect(canDeleteTask({ actorRole: "member", actorUserId: "u1", taskCreatedBy: "u2" })).toBe(
      false,
    );
    expect(canDeleteTask({ actorRole: "member", actorUserId: "u1", taskCreatedBy: null })).toBe(
      false,
    );
    expect(canDeleteTask({ actorRole: "viewer", actorUserId: "u1", taskCreatedBy: "u1" })).toBe(
      false,
    );
  });
});
