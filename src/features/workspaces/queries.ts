import { cache } from "react";
import { getCurrentUser } from "@/features/auth/queries";
import { getActiveWorkspaceCookie } from "@/features/workspaces/cookies";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/types/domain";

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  createdAt: string;
}

export interface WorkspaceMemberDirectoryItem {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: WorkspaceRole;
  joinedAt: string;
  isSelf: boolean;
}

export const listUserWorkspaces = cache(async (): Promise<WorkspaceSummary[]> => {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data: memberships, error } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, joined_at, workspaces(id, name, slug, created_at)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true })
    .limit(100);

  if (error || !memberships) return [];

  const result: WorkspaceSummary[] = [];
  for (const row of memberships) {
    const ws = row.workspaces as unknown as {
      id: string;
      name: string;
      slug: string;
      created_at: string;
    } | null;
    if (!ws) continue;
    result.push({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      role: row.role,
      createdAt: ws.created_at,
    });
  }

  return result;
});

/**
 * Resolves and verifies the active workspace membership server-side.
 * Request-scoped via React.cache() so layout and page share one verified fetch.
 * Never trusts cookie/URL IDs without a verified workspace_members row under the user JWT.
 */
export const getWorkspaceContext = cache(
  async (
    workspaceId: string,
  ): Promise<{
    userId: string;
    workspace: WorkspaceSummary;
    workspaces: WorkspaceSummary[];
  } | null> => {
    if (!uuidSchema.safeParse(workspaceId).success) {
      return null;
    }

    const [user, workspaces] = await Promise.all([getCurrentUser(), listUserWorkspaces()]);
    if (!user) return null;

    const active = workspaces.find((ws) => ws.id === workspaceId);
    if (!active) {
      return null;
    }

    return {
      userId: user.id,
      workspace: active,
      workspaces,
    };
  },
);

export const getPreferredActiveWorkspace = cache(
  async (): Promise<{
    active: WorkspaceSummary | null;
    workspaces: WorkspaceSummary[];
  }> => {
    const [workspaces, cookieId] = await Promise.all([
      listUserWorkspaces(),
      getActiveWorkspaceCookie(),
    ]);
    if (workspaces.length === 0) {
      return { active: null, workspaces: [] };
    }

    const matched = cookieId ? workspaces.find((ws) => ws.id === cookieId) : undefined;
    return {
      active: matched ?? workspaces[0] ?? null,
      workspaces,
    };
  },
);

/**
 * Lists workspace members using explicit safe profile columns only (NO email).
 * Uses a single relational join to avoid N+1 queries and React.cache() for per-request dedup.
 */
export const listWorkspaceMembers = cache(
  async (workspaceId: string, currentUserId: string): Promise<WorkspaceMemberDirectoryItem[]> => {
    if (!uuidSchema.safeParse(workspaceId).success) {
      return [];
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("workspace_members")
      .select("user_id, role, joined_at, profiles(display_name, avatar_url)")
      .eq("workspace_id", workspaceId)
      .order("joined_at", { ascending: true })
      .limit(200);

    if (error || !data) return [];

    return data.map((row) => {
      const profile = row.profiles as unknown as {
        display_name: string;
        avatar_url: string | null;
      } | null;
      return {
        userId: row.user_id,
        displayName: profile?.display_name ?? "TeamBoard Member",
        avatarUrl: profile?.avatar_url ?? null,
        role: row.role,
        joinedAt: row.joined_at,
        isSelf: row.user_id === currentUserId,
      };
    });
  },
);
