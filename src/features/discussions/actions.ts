"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  createDiscussionListSchema,
  createDiscussionSchema,
  createReplySchema,
  deleteDiscussionSchema,
  deleteReplySchema,
  moveDiscussionListSchema,
  setDiscussionListArchivedSchema,
  toggleDiscussionPinSchema,
  updateDiscussionSchema,
  updateReplySchema,
} from "@/features/discussions/schemas";
import { extractMentionedUserIds } from "@/features/discussions/utils";
import {
  canCreateDiscussion,
  canDeleteDiscussion,
  canDeleteDiscussionReply,
  canEditDiscussion,
  canEditDiscussionReply,
  canReplyDiscussion,
} from "@/lib/auth/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/types/domain";

export interface DiscussionActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  discussionId?: string;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  notFound: "Discussion or project not found.",
  archivedProject: "This project is archived and read-only.",
  generic: "Something went wrong. Please try again.",
} as const;

async function getCallerRole(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  workspaceId: string,
  userId: string,
): Promise<WorkspaceRole | null> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return data.role;
}

async function getActiveProject(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  workspaceId: string,
  projectId: string,
): Promise<{ status: "active" | "archived" } | null> {
  const { data } = await supabase
    .from("projects")
    .select("status")
    .eq("workspace_id", workspaceId)
    .eq("id", projectId)
    .maybeSingle();
  return data ?? null;
}

async function sendMentionNotifications(params: {
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>;
  workspaceId: string;
  discussionId: string;
  body: string;
}) {
  const { supabase, workspaceId, discussionId, body } = params;
  if (!body.includes("@")) return;

  const { data: members, error: membersError } = await supabase
    .from("workspace_members")
    .select("user_id, profiles(display_name)")
    .eq("workspace_id", workspaceId)
    .limit(200);

  if (membersError) {
    console.error("[discussions] failed to load mention directory", { code: membersError.code });
    return;
  }

  const directory = (members ?? []).map((m) => {
    const profile = m.profiles as unknown as { display_name: string } | null;
    return { userId: m.user_id, displayName: profile?.display_name ?? "" };
  });

  const mentionedIds = extractMentionedUserIds(body, directory);
  if (mentionedIds.length === 0) return;

  const { error: notifyError } = await supabase.rpc("notify_discussion_mentions", {
    p_discussion_id: discussionId,
    p_mentioned_user_ids: mentionedIds,
  });
  if (notifyError) {
    console.error("[discussions] failed to send mention notifications", {
      code: notifyError.code,
    });
  }
}

function revalidateDiscussionPaths(workspaceId: string, projectId: string, discussionId?: string) {
  revalidatePath(`/workspaces/${workspaceId}/projects/${projectId}/discussions`);
  if (discussionId) {
    revalidatePath(`/workspaces/${workspaceId}/projects/${projectId}/discussions/${discussionId}`);
  }
  revalidatePath(`/workspaces/${workspaceId}/activity`);
  revalidatePath(`/workspaces/${workspaceId}/notifications`);
}

export async function createDiscussionListAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = createDiscussionListSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    name: formData.get("name"),
    description: formData.get("description") ?? undefined,
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid list name." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canCreateDiscussion(role)) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { error } = await supabase.from("discussion_lists").insert({
    workspace_id: parsed.data.workspaceId,
    project_id: parsed.data.projectId,
    name: parsed.data.name,
    description: parsed.data.description,
    created_by: user.id,
  });

  if (error) return { status: "error", message: MESSAGES.generic };

  revalidateDiscussionPaths(parsed.data.workspaceId, parsed.data.projectId);
  return { status: "success", message: "Discussion list created." };
}

export async function setDiscussionListArchivedAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = setDiscussionListArchivedSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    listId: formData.get("listId"),
    archived: formData.get("archived") === "true",
  });
  if (!parsed.success) return { status: "error", message: "Invalid discussion list reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canCreateDiscussion(role)) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { data: updated, error } = await supabase
    .from("discussion_lists")
    .update({ archived_at: parsed.data.archived ? new Date().toISOString() : null })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.listId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateDiscussionPaths(parsed.data.workspaceId, parsed.data.projectId);
  return {
    status: "success",
    message: parsed.data.archived ? "List archived." : "List restored.",
  };
}

export async function createDiscussionAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const rawParticipants = formData.getAll("participantIds").map(String).filter(Boolean);
  const parsed = createDiscussionSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    listId: formData.get("listId") ?? undefined,
    title: formData.get("title"),
    body: formData.get("body"),
    isPinned: formData.get("isPinned") === "true",
    isPrivate: formData.get("isPrivate") === "true",
    participantIds: rawParticipants,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canCreateDiscussion(role)) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  // Only owner/admin can pin public discussions on creation (authors can pin their own private ones).
  const allowPin =
    parsed.data.isPinned && (parsed.data.isPrivate || role === "owner" || role === "admin");

  const { data: created, error } = await supabase
    .from("discussions")
    .insert({
      workspace_id: parsed.data.workspaceId,
      project_id: parsed.data.projectId,
      list_id: parsed.data.listId,
      title: parsed.data.title,
      body: parsed.data.body,
      author_id: user.id,
      is_pinned: allowPin,
      is_private: parsed.data.isPrivate,
    })
    .select("id")
    .single();

  if (error || !created) return { status: "error", message: MESSAGES.generic };

  if (parsed.data.isPrivate && parsed.data.participantIds.length > 0) {
    const { data: validMembers, error: validMembersError } = await supabase
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", parsed.data.workspaceId)
      .in("user_id", parsed.data.participantIds);

    if (validMembersError) {
      console.error("[discussions] failed to validate private participants", {
        code: validMembersError.code,
      });
    } else {
      const uniqueTargets = Array.from(
        new Set((validMembers ?? []).map((m) => m.user_id).filter((id) => id !== user.id)),
      );

      if (uniqueTargets.length > 0) {
        const { error: insertMembersError } = await supabase.from("discussion_members").insert(
          uniqueTargets.map((targetId) => ({
            discussion_id: created.id,
            workspace_id: parsed.data.workspaceId,
            user_id: targetId,
            added_by: user.id,
          })),
        );
        if (insertMembersError) {
          console.error("[discussions] failed to add private participants", {
            code: insertMembersError.code,
          });
        }
      }
    }
  }

  await sendMentionNotifications({
    supabase,
    workspaceId: parsed.data.workspaceId,
    discussionId: created.id,
    body: parsed.data.body,
  });

  revalidateDiscussionPaths(parsed.data.workspaceId, parsed.data.projectId, created.id);
  redirect(
    `/workspaces/${parsed.data.workspaceId}/projects/${parsed.data.projectId}/discussions/${created.id}`,
  );
}

export async function updateDiscussionAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const rawParticipants = formData.getAll("participantIds").map(String).filter(Boolean);
  const hasPrivacyField = formData.has("isPrivate");
  const parsed = updateDiscussionSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
    listId: formData.get("listId") ?? undefined,
    title: formData.get("title"),
    body: formData.get("body"),
    isPrivate: hasPrivacyField ? formData.get("isPrivate") === "true" : undefined,
    participantIds: hasPrivacyField ? rawParticipants : undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { data: existing } = await supabase
    .from("discussions")
    .select("id, author_id, is_private")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .maybeSingle();

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    !canEditDiscussion({
      actorRole: role,
      actorUserId: user.id,
      authorId: existing.author_id,
      isPrivate: existing.is_private,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const isAuthor = existing.author_id === user.id;
  if (
    parsed.data.isPrivate !== undefined &&
    parsed.data.isPrivate !== existing.is_private &&
    !isAuthor
  ) {
    return { status: "error", message: "Only the discussion author can change privacy." };
  }

  const nextPrivate =
    isAuthor && parsed.data.isPrivate !== undefined ? parsed.data.isPrivate : existing.is_private;

  const { data: updated, error } = await supabase
    .from("discussions")
    .update({
      list_id: parsed.data.listId,
      title: parsed.data.title,
      body: parsed.data.body,
      is_private: nextPrivate,
    })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  if (isAuthor && nextPrivate && parsed.data.participantIds) {
    const { data: validMembers, error: validMembersError } = await supabase
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", parsed.data.workspaceId)
      .in(
        "user_id",
        parsed.data.participantIds.length > 0
          ? parsed.data.participantIds
          : ["00000000-0000-4000-8000-000000000000"],
      );

    if (validMembersError) {
      console.error("[discussions] failed to validate participants on update", {
        code: validMembersError.code,
      });
      return {
        status: "error",
        message: "Discussion details saved, but participant access could not be updated.",
      };
    }

    const desiredIds = new Set(
      (validMembers ?? []).map((m) => m.user_id).filter((id) => id !== user.id),
    );

    const { data: currentMembers, error: currentMembersError } = await supabase
      .from("discussion_members")
      .select("user_id")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("discussion_id", parsed.data.discussionId);

    if (currentMembersError) {
      console.error("[discussions] failed to read current participants on update", {
        code: currentMembersError.code,
      });
      return {
        status: "error",
        message: "Discussion details saved, but participant access could not be updated.",
      };
    }

    const currentIds = new Set((currentMembers ?? []).map((m) => m.user_id));
    const toAdd = Array.from(desiredIds).filter((id) => !currentIds.has(id));
    const toRemove = Array.from(currentIds).filter((id) => !desiredIds.has(id));

    if (toRemove.length > 0) {
      const { error: removeError } = await supabase
        .from("discussion_members")
        .delete()
        .eq("workspace_id", parsed.data.workspaceId)
        .eq("discussion_id", parsed.data.discussionId)
        .in("user_id", toRemove);
      if (removeError) {
        console.error("[discussions] failed to remove private participants", {
          code: removeError.code,
        });
        return {
          status: "error",
          message: "Discussion details saved, but some participants could not be removed.",
        };
      }
    }

    if (toAdd.length > 0) {
      const { error: addError } = await supabase.from("discussion_members").insert(
        toAdd.map((targetId) => ({
          discussion_id: parsed.data.discussionId,
          workspace_id: parsed.data.workspaceId,
          user_id: targetId,
          added_by: user.id,
        })),
      );
      if (addError) {
        console.error("[discussions] failed to add private participants", { code: addError.code });
        return {
          status: "error",
          message: "Discussion details saved, but some participants could not be added.",
        };
      }
    }
  }

  revalidateDiscussionPaths(
    parsed.data.workspaceId,
    parsed.data.projectId,
    parsed.data.discussionId,
  );
  return { status: "success", message: "Discussion updated." };
}

export async function toggleDiscussionPinAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = toggleDiscussionPinSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
    isPinned: formData.get("isPinned") === "true",
  });
  if (!parsed.success) return { status: "error", message: "Invalid discussion reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { data: existing } = await supabase
    .from("discussions")
    .select("id, author_id, is_private")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .maybeSingle();

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    !canEditDiscussion({
      actorRole: role,
      actorUserId: user.id,
      authorId: existing.author_id,
      isPrivate: existing.is_private,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: updated, error } = await supabase
    .from("discussions")
    .update({ is_pinned: parsed.data.isPinned })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateDiscussionPaths(
    parsed.data.workspaceId,
    parsed.data.projectId,
    parsed.data.discussionId,
  );
  return { status: "success", message: parsed.data.isPinned ? "Pinned." : "Unpinned." };
}

export async function moveDiscussionListAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = moveDiscussionListSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
    listId: formData.get("listId") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: "Invalid list move." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { data: existing } = await supabase
    .from("discussions")
    .select("id, author_id, is_private")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .maybeSingle();

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    !canEditDiscussion({
      actorRole: role,
      actorUserId: user.id,
      authorId: existing.author_id,
      isPrivate: existing.is_private,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: updated, error } = await supabase
    .from("discussions")
    .update({ list_id: parsed.data.listId })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateDiscussionPaths(
    parsed.data.workspaceId,
    parsed.data.projectId,
    parsed.data.discussionId,
  );
  return { status: "success", message: "Moved discussion." };
}

export async function deleteDiscussionAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = deleteDiscussionSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid discussion reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { data: existing } = await supabase
    .from("discussions")
    .select("id, author_id, is_private")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .maybeSingle();

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    !canDeleteDiscussion({
      actorRole: role,
      actorUserId: user.id,
      authorId: existing.author_id,
      isPrivate: existing.is_private,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: deleted, error } = await supabase
    .from("discussions")
    .delete()
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.discussionId)
    .select("id");

  if (error || !deleted || deleted.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateDiscussionPaths(parsed.data.workspaceId, parsed.data.projectId);
  redirect(`/workspaces/${parsed.data.workspaceId}/projects/${parsed.data.projectId}/discussions`);
}

export async function createDiscussionReplyAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = createReplySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid reply." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canReplyDiscussion(role)) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { error } = await supabase.from("discussion_replies").insert({
    workspace_id: parsed.data.workspaceId,
    project_id: parsed.data.projectId,
    discussion_id: parsed.data.discussionId,
    author_id: user.id,
    body: parsed.data.body,
  });

  if (error) return { status: "error", message: MESSAGES.notFound };

  await sendMentionNotifications({
    supabase,
    workspaceId: parsed.data.workspaceId,
    discussionId: parsed.data.discussionId,
    body: parsed.data.body,
  });

  revalidateDiscussionPaths(
    parsed.data.workspaceId,
    parsed.data.projectId,
    parsed.data.discussionId,
  );
  return { status: "success", message: "Reply posted." };
}

export async function updateDiscussionReplyAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = updateReplySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
    replyId: formData.get("replyId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid reply." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const { data: existing } = await supabase
    .from("discussion_replies")
    .select("id, author_id")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("discussion_id", parsed.data.discussionId)
    .eq("id", parsed.data.replyId)
    .maybeSingle();

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    !canEditDiscussionReply({
      actorRole: role,
      actorUserId: user.id,
      authorId: existing.author_id,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: updated, error } = await supabase
    .from("discussion_replies")
    .update({ body: parsed.data.body })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("discussion_id", parsed.data.discussionId)
    .eq("id", parsed.data.replyId)
    .eq("author_id", user.id)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateDiscussionPaths(
    parsed.data.workspaceId,
    parsed.data.projectId,
    parsed.data.discussionId,
  );
  return { status: "success", message: "Reply updated." };
}

export async function deleteDiscussionReplyAction(
  _prev: DiscussionActionState,
  formData: FormData,
): Promise<DiscussionActionState> {
  const parsed = deleteReplySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    discussionId: formData.get("discussionId"),
    replyId: formData.get("replyId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid reply reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const project = await getActiveProject(supabase, parsed.data.workspaceId, parsed.data.projectId);
  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archivedProject };

  const [replyRes, discRes] = await Promise.all([
    supabase
      .from("discussion_replies")
      .select("id, author_id")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("discussion_id", parsed.data.discussionId)
      .eq("id", parsed.data.replyId)
      .maybeSingle(),
    supabase
      .from("discussions")
      .select("is_private")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.discussionId)
      .maybeSingle(),
  ]);

  if (!replyRes.data || !discRes.data) return { status: "error", message: MESSAGES.notFound };

  if (
    !canDeleteDiscussionReply({
      actorRole: role,
      actorUserId: user.id,
      authorId: replyRes.data.author_id,
      discussionIsPrivate: discRes.data.is_private,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: deleted, error } = await supabase
    .from("discussion_replies")
    .delete()
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("discussion_id", parsed.data.discussionId)
    .eq("id", parsed.data.replyId)
    .select("id");

  if (error || !deleted || deleted.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateDiscussionPaths(
    parsed.data.workspaceId,
    parsed.data.projectId,
    parsed.data.discussionId,
  );
  return { status: "success", message: "Reply deleted." };
}
