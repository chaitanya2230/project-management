import { hashInviteToken, isPlausibleRawToken } from "@/features/invites/tokens";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceInvitePublicRow } from "@/types/database";

export type InvitePreviewStatus =
  "valid" | "invalid" | "expired" | "used" | "revoked" | "already_member";

export interface InvitePreviewResult {
  status: InvitePreviewStatus;
  workspaceName: string | null;
  invitedRole: string | null;
  expiresAt: string | null;
}

/**
 * Explicitly selects non-secret invite columns only (never token_hash).
 * RLS ensures owners see all invites and admins see member/viewer invites only.
 */
export async function listWorkspaceInvites(
  workspaceId: string,
): Promise<WorkspaceInvitePublicRow[]> {
  if (!uuidSchema.safeParse(workspaceId).success) {
    return [];
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("workspace_invites")
    .select(
      "id, workspace_id, role, created_by, created_at, expires_at, max_uses, use_count, revoked_at",
    )
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error || !data) return [];
  return data;
}

export async function previewInviteByRawToken(rawToken: string): Promise<InvitePreviewResult> {
  if (!isPlausibleRawToken(rawToken)) {
    return { status: "invalid", workspaceName: null, invitedRole: null, expiresAt: null };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { status: "invalid", workspaceName: null, invitedRole: null, expiresAt: null };
  }

  const tokenHash = hashInviteToken(rawToken);
  const { data, error } = await supabase.rpc("preview_workspace_invite", {
    p_token_hash: tokenHash,
  });

  if (error || !data || data.length === 0) {
    return { status: "invalid", workspaceName: null, invitedRole: null, expiresAt: null };
  }

  const row = data[0];
  if (!row) {
    return { status: "invalid", workspaceName: null, invitedRole: null, expiresAt: null };
  }

  return {
    status: row.status as InvitePreviewStatus,
    workspaceName: row.workspace_name,
    invitedRole: row.invited_role,
    expiresAt: row.expires_at,
  };
}
