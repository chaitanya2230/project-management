export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";

export type ProjectStatus = "active" | "archived";

export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };
