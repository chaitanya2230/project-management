import { isDiscussionUnread } from "@/features/discussions/utils";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface DiscussionListItem {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  position: number;
  archivedAt: string | null;
}

export interface DiscussionSummaryItem {
  id: string;
  workspaceId: string;
  projectId: string;
  listId: string | null;
  listName: string | null;
  title: string;
  body: string;
  authorId: string | null;
  authorName: string;
  isPinned: boolean;
  isPrivate: boolean;
  archivedAt: string | null;
  replyCount: number;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
  isUnread: boolean;
}

export interface DiscussionReplyItem {
  id: string;
  discussionId: string;
  authorId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiscussionDetailData {
  discussion: DiscussionSummaryItem;
  participantIds: string[];
  participants: { userId: string; displayName: string }[];
  replies: DiscussionReplyItem[];
  participantsLoadFailed?: boolean;
  repliesLoadFailed?: boolean;
}

export async function listDiscussionLists(
  workspaceId: string,
  projectId: string,
): Promise<DiscussionListItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success || !uuidSchema.safeParse(projectId).success) {
    return [];
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("discussion_lists")
    .select("id, project_id, name, description, position, archived_at")
    .eq("workspace_id", workspaceId)
    .eq("project_id", projectId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(100);

  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    description: row.description,
    position: row.position,
    archivedAt: row.archived_at,
  }));
}

export async function listProjectDiscussions(
  workspaceId: string,
  projectId: string,
  currentUserId: string,
): Promise<DiscussionSummaryItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success || !uuidSchema.safeParse(projectId).success) {
    return [];
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const [discRes, lists, readsRes] = await Promise.all([
    supabase
      .from("discussions")
      .select(
        "id, workspace_id, project_id, list_id, title, body, author_id, is_pinned, is_private, archived_at, reply_count, last_activity_at, created_at, updated_at, profiles(display_name)",
      )
      .eq("workspace_id", workspaceId)
      .eq("project_id", projectId)
      .order("is_pinned", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .limit(200),
    listDiscussionLists(workspaceId, projectId),
    supabase
      .from("discussion_reads")
      .select("discussion_id, last_read_at")
      .eq("workspace_id", workspaceId)
      .eq("user_id", currentUserId)
      .limit(500),
  ]);

  if (discRes.error || !discRes.data) {
    if (discRes.error) {
      console.error("[discussions] failed to list discussions", { code: discRes.error.code });
    }
    return [];
  }

  const listNameById = new Map(lists.map((l) => [l.id, l.name]));
  const lastReadByDisc = new Map(
    (readsRes.data ?? []).map((r) => [r.discussion_id, r.last_read_at]),
  );

  return discRes.data.map((row) => {
    const author = row.profiles as unknown as { display_name: string } | null;
    const lastReadAt = lastReadByDisc.get(row.id) ?? null;
    return {
      id: row.id,
      workspaceId: row.workspace_id,
      projectId: row.project_id,
      listId: row.list_id,
      listName: row.list_id ? (listNameById.get(row.list_id) ?? null) : null,
      title: row.title,
      body: row.body,
      authorId: row.author_id,
      authorName: author?.display_name ?? "Former member",
      isPinned: row.is_pinned,
      isPrivate: row.is_private,
      archivedAt: row.archived_at,
      replyCount: row.reply_count,
      lastActivityAt: row.last_activity_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isUnread:
        row.author_id === currentUserId && !lastReadAt && row.reply_count === 0
          ? false
          : isDiscussionUnread(row.last_activity_at, lastReadAt),
    };
  });
}

export async function getDiscussionDetail(
  workspaceId: string,
  projectId: string,
  discussionId: string,
  currentUserId: string,
): Promise<DiscussionDetailData | null> {
  if (
    !uuidSchema.safeParse(workspaceId).success ||
    !uuidSchema.safeParse(projectId).success ||
    !uuidSchema.safeParse(discussionId).success
  ) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const [discRes, repliesRes, membersRes, lists] = await Promise.all([
    supabase
      .from("discussions")
      .select(
        "id, workspace_id, project_id, list_id, title, body, author_id, is_pinned, is_private, archived_at, reply_count, last_activity_at, created_at, updated_at, profiles(display_name)",
      )
      .eq("workspace_id", workspaceId)
      .eq("project_id", projectId)
      .eq("id", discussionId)
      .maybeSingle(),
    supabase
      .from("discussion_replies")
      .select("id, discussion_id, author_id, body, created_at, updated_at, profiles(display_name)")
      .eq("workspace_id", workspaceId)
      .eq("project_id", projectId)
      .eq("discussion_id", discussionId)
      .order("created_at", { ascending: true })
      .limit(300),
    supabase
      .from("discussion_members")
      .select("user_id, profiles!discussion_members_user_id_fkey(display_name)")
      .eq("workspace_id", workspaceId)
      .eq("discussion_id", discussionId)
      .limit(100),
    listDiscussionLists(workspaceId, projectId),
  ]);

  if (discRes.error || !discRes.data) {
    if (discRes.error) {
      console.error("[discussions] failed to load discussion detail", { code: discRes.error.code });
    }
    return null;
  }

  const repliesLoadFailed = Boolean(repliesRes.error);
  if (repliesRes.error) {
    console.error("[discussions] failed to load replies", { code: repliesRes.error.code });
  }

  const participantsLoadFailed = Boolean(membersRes.error);
  if (membersRes.error) {
    console.error("[discussions] failed to load participants", { code: membersRes.error.code });
  }

  // Mark as read for current viewer using UPDATE-then-INSERT so column-level
  // GRANT UPDATE (last_read_at) works without broadening update privileges.
  const nowIso = new Date().toISOString();
  const { data: updatedRead, error: updateReadError } = await supabase
    .from("discussion_reads")
    .update({ last_read_at: nowIso })
    .eq("discussion_id", discussionId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", currentUserId)
    .select("discussion_id");

  if (updateReadError) {
    console.error("[discussions] failed to update read state", { code: updateReadError.code });
  } else if (!updatedRead || updatedRead.length === 0) {
    const { error: insertReadError } = await supabase.from("discussion_reads").insert({
      discussion_id: discussionId,
      workspace_id: workspaceId,
      user_id: currentUserId,
      last_read_at: nowIso,
    });
    if (insertReadError && insertReadError.code !== "23505") {
      console.error("[discussions] failed to insert read state", { code: insertReadError.code });
    }
  }

  const row = discRes.data;
  const author = row.profiles as unknown as { display_name: string } | null;
  const listNameById = new Map(lists.map((l) => [l.id, l.name]));

  const participants = (membersRes.data ?? []).map((m) => {
    const profile = m.profiles as unknown as { display_name: string } | null;
    return { userId: m.user_id, displayName: profile?.display_name ?? "TeamBoard Member" };
  });

  const replies: DiscussionReplyItem[] = (repliesRes.data ?? []).map((r) => {
    const rAuthor = r.profiles as unknown as { display_name: string } | null;
    return {
      id: r.id,
      discussionId: r.discussion_id,
      authorId: r.author_id,
      authorName: rAuthor?.display_name ?? "Former member",
      body: r.body,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  return {
    discussion: {
      id: row.id,
      workspaceId: row.workspace_id,
      projectId: row.project_id,
      listId: row.list_id,
      listName: row.list_id ? (listNameById.get(row.list_id) ?? null) : null,
      title: row.title,
      body: row.body,
      authorId: row.author_id,
      authorName: author?.display_name ?? "Former member",
      isPinned: row.is_pinned,
      isPrivate: row.is_private,
      archivedAt: row.archived_at,
      replyCount: row.reply_count,
      lastActivityAt: row.last_activity_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isUnread: false,
    },
    participantIds: participants.map((p) => p.userId),
    participants,
    replies,
    participantsLoadFailed,
    repliesLoadFailed,
  };
}
