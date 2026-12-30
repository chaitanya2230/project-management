import { describe, expect, it } from "vitest";
import { canCreateProject, canDeleteProject, canEditProject } from "@/lib/auth/permissions";

describe("project role permissions", () => {
  it("allows owner, admin, and member to create projects; blocks viewer", () => {
    expect(canCreateProject("owner")).toBe(true);
    expect(canCreateProject("admin")).toBe(true);
    expect(canCreateProject("member")).toBe(true);
    expect(canCreateProject("viewer")).toBe(false);
  });

  it("allows owner and admin to edit any project regardless of creator", () => {
    expect(
      canEditProject({ actorRole: "owner", actorUserId: "u1", projectCreatedBy: "u2" }),
    ).toBe(true);
    expect(
      canEditProject({ actorRole: "admin", actorUserId: "u1", projectCreatedBy: null }),
    ).toBe(true);
  });

  it("allows member to edit only projects they created", () => {
    expect(
      canEditProject({ actorRole: "member", actorUserId: "u1", projectCreatedBy: "u1" }),
    ).toBe(true);
    expect(
      canEditProject({ actorRole: "member", actorUserId: "u1", projectCreatedBy: "u2" }),
    ).toBe(false);
    expect(
      canEditProject({ actorRole: "member", actorUserId: "u1", projectCreatedBy: null }),
    ).toBe(false);
  });

  it("blocks viewer from editing even if they previously created the project", () => {
    expect(
      canEditProject({ actorRole: "viewer", actorUserId: "u1", projectCreatedBy: "u1" }),
    ).toBe(false);
  });

  it("allows only owner and admin to delete projects", () => {
    expect(canDeleteProject("owner")).toBe(true);
    expect(canDeleteProject("admin")).toBe(true);
    expect(canDeleteProject("member")).toBe(false);
    expect(canDeleteProject("viewer")).toBe(false);
  });
});
