import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface TaskCommentItem {
  id: string;
  taskId: string;
  authorId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityFeedItem {
  id: string;
  action: string;
  entityType: string;
  actorName: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type:
    | "task_assigned"
    | "task_comment"
    | "project_created"
    | "discussion_created"
    | "discussion_reply"
    | "discussion_mention";
  title: string;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface TaskAttachmentItem {
  id: string;
  taskId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string | null;
  createdAt: string;
}

export async function listTaskComments(
  workspaceId: string,
  taskId: string,
): Promise<TaskCommentItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success || !uuidSchema.safeParse(taskId).success) {
    return [];
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("task_comments")
    .select("id, task_id, author_id, body, created_at, updated_at, profiles(display_name)")
    .eq("workspace_id", workspaceId)
    .eq("task_id", taskId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error || !data) return [];

  return data.map((row) => {
    const author = row.profiles as unknown as { display_name: string } | null;
    return {
      id: row.id,
      taskId: row.task_id,
      authorId: row.author_id,
      authorName: author?.display_name ?? "Former member",
      body: row.body,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export async function listWorkspaceActivity(workspaceId: string): Promise<ActivityFeedItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("activity_events")
    .select("id, action, entity_type, metadata, created_at, profiles(display_name)")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error || !data) return [];

  return data.map((row) => {
    const actor = row.profiles as unknown as { display_name: string } | null;
    return {
      id: row.id,
      action: row.action,
      entityType: row.entity_type,
      actorName: actor?.display_name ?? "System",
      metadata:
        row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : {},
      createdAt: row.created_at,
    };
  });
}

export async function listUserNotifications(workspaceId: string): Promise<NotificationItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, link_path, read_at, created_at")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    linkPath: row.link_path,
    readAt: row.read_at,
    createdAt: row.created_at,
  }));
}

export async function getUnreadNotificationCount(workspaceId: string): Promise<number> {
  if (!uuidSchema.safeParse(workspaceId).success) return 0;

  const supabase = await createServerSupabaseClient();
  if (!supabase) return 0;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 0;

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) return 0;
  return count ?? 0;
}
