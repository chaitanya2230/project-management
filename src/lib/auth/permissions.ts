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

export function canCreateProject(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canEditProject(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  projectCreatedBy: string | null;
}): boolean {
  const { actorRole, actorUserId, projectCreatedBy } = params;
  if (actorRole === "owner" || actorRole === "admin") return true;
  if (actorRole === "member") {
    return projectCreatedBy !== null && projectCreatedBy === actorUserId;
  }
  return false;
}

export function canDeleteProject(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin";
}

export function canCreateTask(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canEditTask(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canManageTaskPlanning(role: WorkspaceRole): boolean {
  return role === "owner";
}

export function canDeleteTask(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  taskCreatedBy: string | null;
}): boolean {
  const { actorRole, actorUserId, taskCreatedBy } = params;
  if (actorRole === "owner" || actorRole === "admin") return true;
  if (actorRole === "member") {
    return taskCreatedBy !== null && taskCreatedBy === actorUserId;
  }
  return false;
}

export type TemplateVisibility = "private" | "workspace";

export function canCreateTemplate(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canEditTemplate(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  templateCreatedBy: string | null;
  visibility: TemplateVisibility;
  isSystem?: boolean;
}): boolean {
  const { actorRole, actorUserId, templateCreatedBy, visibility, isSystem = false } = params;
  if (isSystem || actorRole === "viewer") return false;
  if (templateCreatedBy !== null && templateCreatedBy === actorUserId) return true;
  if (visibility === "workspace" && (actorRole === "owner" || actorRole === "admin")) return true;
  return false;
}

export function canDeleteTemplate(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  templateCreatedBy: string | null;
  visibility: TemplateVisibility;
  isSystem?: boolean;
}): boolean {
  return canEditTemplate(params);
}

export function canUseTemplate(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  templateCreatedBy: string | null;
  visibility: TemplateVisibility;
  isArchived: boolean;
  isSystem?: boolean;
}): boolean {
  const {
    actorRole,
    actorUserId,
    templateCreatedBy,
    visibility,
    isArchived,
    isSystem = false,
  } = params;
  if (isArchived || actorRole === "viewer") return false;
  if (isSystem || visibility === "workspace") return true;
  return templateCreatedBy !== null && templateCreatedBy === actorUserId;
}

export function canCreateDiscussion(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canEditDiscussion(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  authorId: string | null;
  isPrivate: boolean;
}): boolean {
  const { actorRole, actorUserId, authorId, isPrivate } = params;
  if (actorRole === "viewer") return false;
  if (authorId !== null && authorId === actorUserId) return true;
  if (!isPrivate && (actorRole === "owner" || actorRole === "admin")) return true;
  return false;
}

export function canDeleteDiscussion(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  authorId: string | null;
  isPrivate: boolean;
}): boolean {
  return canEditDiscussion(params);
}

export function canReplyDiscussion(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canEditDiscussionReply(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  authorId: string | null;
}): boolean {
  const { actorRole, actorUserId, authorId } = params;
  if (actorRole === "viewer") return false;
  return authorId !== null && authorId === actorUserId;
}

export function canDeleteDiscussionReply(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  authorId: string | null;
  discussionIsPrivate: boolean;
}): boolean {
  const { actorRole, actorUserId, authorId, discussionIsPrivate } = params;
  if (actorRole === "viewer") return false;
  if (authorId !== null && authorId === actorUserId) return true;
  if (!discussionIsPrivate && (actorRole === "owner" || actorRole === "admin")) return true;
  return false;
}

export function canCreateCalendarEvent(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

export function canManageCalendarEvent(params: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  eventCreatedBy: string | null;
}): boolean {
  const { actorRole, actorUserId, eventCreatedBy } = params;
  if (actorRole === "owner" || actorRole === "admin") return true;
  if (actorRole === "member") {
    return eventCreatedBy !== null && eventCreatedBy === actorUserId;
  }
  return false;
}

export function canEditMilestone(role: WorkspaceRole): boolean {
  return role === "owner" || role === "admin" || role === "member";
}
