"use server";

import { revalidatePath } from "next/cache";
import {
  attachmentReferenceSchema,
  createCommentSchema,
  deleteCommentSchema,
  notificationIdSchema,
  updateCommentSchema,
} from "@/features/collaboration/schemas";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface CollabActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

const SIGNED_URL_TTL_SECONDS = 60;

export async function createCommentAction(
  _prev: CollabActionState,
  formData: FormData,
): Promise<CollabActionState> {
  const parsed = createCommentSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    taskId: formData.get("taskId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid comment." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { data: member } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member || member.role === "viewer") {
    return { status: "error", message: "You do not have permission to comment." };
  }

  const { data: task } = await supabase
    .from("tasks")
    .select("id, projects(status)")
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();
  if (!task) return { status: "error", message: "Task not found." };
  const taskProject = task.projects as unknown as { status: string } | null;
  if (taskProject?.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { error } = await supabase.from("task_comments").insert({
    workspace_id: parsed.data.workspaceId,
    task_id: parsed.data.taskId,
    author_id: user.id,
    body: parsed.data.body,
  });

  if (error) return { status: "error", message: "Could not post comment." };

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/tasks`);
  return { status: "success", message: "Comment posted." };
}

export async function updateCommentAction(
  _prev: CollabActionState,
  formData: FormData,
): Promise<CollabActionState> {
  const parsed = updateCommentSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    commentId: formData.get("commentId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid comment." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { data: member } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member || member.role === "viewer") {
    return { status: "error", message: "You do not have permission to edit comments." };
  }

  const { data: existing } = await supabase
    .from("task_comments")
    .select("id, tasks(projects(status))")
    .eq("id", parsed.data.commentId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();
  if (!existing) {
    return { status: "error", message: "Comment not found." };
  }
  const commentTask = existing.tasks as unknown as { projects: { status: string } | null } | null;
  if (commentTask?.projects?.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { data: updated, error } = await supabase
    .from("task_comments")
    .update({ body: parsed.data.body })
    .eq("id", parsed.data.commentId)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("author_id", user.id)
    .select("id");

  if (error) return { status: "error", message: "Could not update comment." };
  if (!updated || updated.length === 0) {
    return {
      status: "error",
      message: "Comment not found or you do not have permission to edit it.",
    };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/tasks`);
  return { status: "success", message: "Comment updated." };
}

export async function deleteCommentAction(
  _prev: CollabActionState,
  formData: FormData,
): Promise<CollabActionState> {
  const parsed = deleteCommentSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    commentId: formData.get("commentId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid comment reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { data: member } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member || member.role === "viewer") {
    return { status: "error", message: "You do not have permission to delete comments." };
  }

  const { data: existing } = await supabase
    .from("task_comments")
    .select("id, tasks(projects(status))")
    .eq("id", parsed.data.commentId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();
  if (!existing) {
    return { status: "error", message: "Comment not found." };
  }
  const commentTask = existing.tasks as unknown as { projects: { status: string } | null } | null;
  if (commentTask?.projects?.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { data: deleted, error } = await supabase
    .from("task_comments")
    .delete()
    .eq("id", parsed.data.commentId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: "Could not delete comment." };
  if (!deleted || deleted.length === 0) {
    return {
      status: "error",
      message: "Comment not found or you do not have permission to delete it.",
    };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/tasks`);
  return { status: "success", message: "Comment deleted." };
}

export async function markNotificationReadAction(
  _prev: CollabActionState,
  formData: FormData,
): Promise<CollabActionState> {
  const parsed = notificationIdSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    notificationId: formData.get("notificationId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid notification." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { data: updated, error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data.notificationId)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .select("id");

  if (error) return { status: "error", message: "Could not mark notification as read." };
  if (!updated || updated.length === 0) {
    return { status: "error", message: "Notification not found." };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/notifications`);
  return { status: "success" };
}

export async function markAllNotificationsReadAction(
  workspaceId: string,
): Promise<CollabActionState> {
  if (!uuidSchema.safeParse(workspaceId).success) {
    return { status: "error", message: "Invalid workspace reference." };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) return { status: "error", message: "Could not update notifications." };

  revalidatePath(`/workspaces/${workspaceId}/notifications`);
  return { status: "success", message: "All notifications marked as read." };
}

export async function createAttachmentSignedUrlAction(input: {
  workspaceId: string;
  attachmentId: string;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const parsed = attachmentReferenceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid attachment reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, error: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in to continue." };

  const { data: row } = await supabase
    .from("task_attachments")
    .select("storage_path")
    .eq("id", parsed.data.attachmentId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!row) return { ok: false, error: "Attachment not found." };

  const { data: signed, error } = await supabase.storage
    .from("task-attachments")
    .createSignedUrl(row.storage_path, SIGNED_URL_TTL_SECONDS);

  if (error || !signed?.signedUrl) {
    return { ok: false, error: "Could not generate download link." };
  }

  return { ok: true, url: signed.signedUrl };
}
