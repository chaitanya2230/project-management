import type { TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

export const APP_NAME = "TeamBoard";

export const WORKSPACE_ROLES: readonly WorkspaceRole[] = [
  "owner",
  "admin",
  "member",
  "viewer",
] as const;

export const TASK_STATUSES: readonly TaskStatus[] = ["todo", "in_progress", "done"] as const;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

export const TASK_PRIORITIES: readonly TaskPriority[] = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export const INVITE_RULES = {
  maxUses: 1,
  expiresInDays: 7,
  allowedRoles: ["admin", "member", "viewer"] as readonly Exclude<WorkspaceRole, "owner">[],
} as const;

export type NavIconKey = "dashboard" | "projects" | "tasks" | "team" | "settings";

export interface PrimaryNavItem {
  label: string;
  href: string;
  icon: NavIconKey;
  phaseNote: string;
}

/**
 * MVP primary navigation. Calendar is intentionally deferred to Phase 7.
 */
export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard", phaseNote: "Phase 3 / 5" },
  { label: "Projects", href: "/projects", icon: "projects", phaseNote: "Phase 4" },
  { label: "Tasks", href: "/tasks", icon: "tasks", phaseNote: "Phase 5" },
  { label: "Team", href: "/team", icon: "team", phaseNote: "Phase 3" },
  { label: "Settings", href: "/settings", icon: "settings", phaseNote: "Phase 2 / 3" },
] as const;
