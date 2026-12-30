import type { WorkspaceRole } from "@/types/domain";

export type InviteRole = Exclude<WorkspaceRole, "owner">;

export function canUpdateWorkspace(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin";
}

export function canDeleteWorkspace(role: WorkspaceRole): boolean {
  return role === "owner";
}

export function canTransferOwnership(role: WorkspaceRole): boolean {
  return role === "owner";
}

export function getAllowedInviteRoles(actorRole: WorkspaceRole): readonly InviteRole[] {
  if (actorRole === "owner") {
    return ["admin", "member", "viewer"] as const;
  }
  if (actorRole === "admin") {
    return ["member", "viewer"] as const;
  }
  return [] as const;
}

export function canCreateInviteForRole(actorRole: WorkspaceRole, targetRole: string): boolean {
  const allowed = getAllowedInviteRoles(actorRole);
  return (allowed as readonly string[]).includes(targetRole);
}

export function canRevokeInvite(actorRole: WorkspaceRole, inviteRole: InviteRole): boolean {
  if (actorRole === "owner") return true;
  if (actorRole === "admin") return inviteRole === "member" || inviteRole === "viewer";
  return false;
}

export function getAssignableRoles(
  actorRole: WorkspaceRole,
  targetCurrentRole: WorkspaceRole,
  isSelf: boolean,
): readonly WorkspaceRole[] {
  if (isSelf) return [];
  if (actorRole === "owner") {
    return ["owner", "admin", "member", "viewer"] as const;
  }
  if (actorRole === "admin" && (targetCurrentRole === "member" || targetCurrentRole === "viewer")) {
    return ["member", "viewer"] as const;
  }
  return [];
}

export function canChangeMemberRole(params: {
  actorRole: WorkspaceRole;
  targetCurrentRole: WorkspaceRole;
  targetNewRole: WorkspaceRole;
  isSelf: boolean;
}): boolean {
  const { actorRole, targetCurrentRole, targetNewRole, isSelf } = params;
  if (isSelf) return false;
  if (targetCurrentRole === targetNewRole) return false;
  const assignable = getAssignableRoles(actorRole, targetCurrentRole, isSelf);
  return assignable.includes(targetNewRole);
}

export function canRemoveMember(params: {
  actorRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  isSelf: boolean;
  ownerCount: number;
}): boolean {
  const { actorRole, targetRole, isSelf, ownerCount } = params;
  if (targetRole === "owner" && ownerCount <= 1) {
    return false;
  }
  if (isSelf) return true;
  if (actorRole === "owner") return true;
  if (actorRole === "admin") {
    return targetRole === "member" || targetRole === "viewer";
  }
  return false;
}
