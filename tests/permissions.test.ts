import { describe, expect, it } from "vitest";
import {
  canChangeMemberRole,
  canCreateInviteForRole,
  canDeleteWorkspace,
  canRemoveMember,
  canRevokeInvite,
  canTransferOwnership,
  canUpdateWorkspace,
  getAllowedInviteRoles,
  getAssignableRoles,
} from "@/lib/auth/permissions";

describe("workspace RBAC permissions", () => {
  it("restricts workspace updates, deletion, and ownership transfer correctly", () => {
    expect(canUpdateWorkspace("owner")).toBe(true);
    expect(canUpdateWorkspace("admin")).toBe(true);
    expect(canUpdateWorkspace("member")).toBe(false);
    expect(canUpdateWorkspace("viewer")).toBe(false);

    expect(canDeleteWorkspace("owner")).toBe(true);
    expect(canDeleteWorkspace("admin")).toBe(false);
    expect(canDeleteWorkspace("member")).toBe(false);
    expect(canDeleteWorkspace("viewer")).toBe(false);

    expect(canTransferOwnership("owner")).toBe(true);
    expect(canTransferOwnership("admin")).toBe(false);
  });

  it("enforces invitation role hierarchy and never allows owner invites", () => {
    expect(getAllowedInviteRoles("owner")).toEqual(["admin", "member", "viewer"]);
    expect(getAllowedInviteRoles("admin")).toEqual(["member", "viewer"]);
    expect(getAllowedInviteRoles("member")).toEqual([]);
    expect(getAllowedInviteRoles("viewer")).toEqual([]);

    expect(canCreateInviteForRole("owner", "owner")).toBe(false);
    expect(canCreateInviteForRole("owner", "admin")).toBe(true);
    expect(canCreateInviteForRole("admin", "admin")).toBe(false);
    expect(canCreateInviteForRole("admin", "member")).toBe(true);
    expect(canCreateInviteForRole("member", "viewer")).toBe(false);

    expect(canRevokeInvite("owner", "admin")).toBe(true);
    expect(canRevokeInvite("admin", "admin")).toBe(false);
    expect(canRevokeInvite("admin", "member")).toBe(true);
    expect(canRevokeInvite("viewer", "viewer")).toBe(false);
  });

  it("blocks self role changes and admin privilege escalation", () => {
    expect(getAssignableRoles("owner", "member", true)).toEqual([]);
    expect(
      canChangeMemberRole({
        actorRole: "owner",
        targetCurrentRole: "owner",
        targetNewRole: "member",
        isSelf: true,
      }),
    ).toBe(false);

    expect(
      canChangeMemberRole({
        actorRole: "admin",
        targetCurrentRole: "member",
        targetNewRole: "admin",
        isSelf: false,
      }),
    ).toBe(false);

    expect(
      canChangeMemberRole({
        actorRole: "admin",
        targetCurrentRole: "admin",
        targetNewRole: "member",
        isSelf: false,
      }),
    ).toBe(false);

    expect(
      canChangeMemberRole({
        actorRole: "admin",
        targetCurrentRole: "member",
        targetNewRole: "viewer",
        isSelf: false,
      }),
    ).toBe(true);

    expect(
      canChangeMemberRole({
        actorRole: "member",
        targetCurrentRole: "viewer",
        targetNewRole: "member",
        isSelf: false,
      }),
    ).toBe(false);
  });

  it("enforces last-owner protection and removal hierarchy", () => {
    expect(
      canRemoveMember({ actorRole: "owner", targetRole: "owner", isSelf: true, ownerCount: 1 }),
    ).toBe(false);
    expect(
      canRemoveMember({ actorRole: "owner", targetRole: "owner", isSelf: true, ownerCount: 2 }),
    ).toBe(true);
    expect(
      canRemoveMember({ actorRole: "viewer", targetRole: "viewer", isSelf: true, ownerCount: 1 }),
    ).toBe(true);
    expect(
      canRemoveMember({ actorRole: "admin", targetRole: "owner", isSelf: false, ownerCount: 2 }),
    ).toBe(false);
    expect(
      canRemoveMember({ actorRole: "admin", targetRole: "admin", isSelf: false, ownerCount: 1 }),
    ).toBe(false);
    expect(
      canRemoveMember({ actorRole: "admin", targetRole: "viewer", isSelf: false, ownerCount: 1 }),
    ).toBe(true);
    expect(
      canRemoveMember({ actorRole: "member", targetRole: "viewer", isSelf: false, ownerCount: 1 }),
    ).toBe(false);
  });
});
