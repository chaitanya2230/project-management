"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createInviteSchema,
  inviteTokenSchema,
  revokeInviteSchema,
} from "@/features/invites/schemas";
import { generateInviteToken, hashInviteToken } from "@/features/invites/tokens";
import { setActiveWorkspaceCookie } from "@/features/workspaces/cookies";
import { canCreateInviteForRole, canRevokeInvite } from "@/lib/auth/permissions";
import { INVITE_RULES } from "@/lib/constants";
import { getAppUrl } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface InviteFormState {
  status: "idle" | "success" | "error";
  message?: string;
  /** Raw invite link returned ONCE immediately on creation; never stored in DB. */
  generatedLink?: string;
  generatedRole?: string;
  expiresAt?: string;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to manage this invitation.",
  invalidLink: "This invitation link is invalid or cannot be used.",
  expired: "This invitation link has expired. Ask an owner or admin for a new one.",
  used: "This single-use invitation link has already been used.",
  revoked: "This invitation link has been revoked.",
  generic: "Something went wrong. Please try again.",
} as const;

export async function createInviteAction(
  _prevState: InviteFormState,
  formData: FormData,
): Promise<InviteFormState> {
  const parsed = createInviteSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Select a valid invitation role." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || !canCreateInviteForRole(membership.role, parsed.data.role)) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const rawToken = generateInviteToken();
  const tokenHash = hashInviteToken(rawToken);

  // Expiry is computed authoritatively by PostgreSQL DEFAULT (now() + interval '7 days')
  // to avoid Node-vs-Postgres clock skew and prevent client-controlled expiry windows.
  const { error } = await supabase.from("workspace_invites").insert({
    workspace_id: parsed.data.workspaceId,
    token_hash: tokenHash,
    role: parsed.data.role,
    created_by: user.id,
    max_uses: INVITE_RULES.maxUses,
  });

  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  const generatedLink = `${getAppUrl()}/invite/${rawToken}`;
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/team`);

  return {
    status: "success",
    message: "Single-use invite link created. Copy it now — it will not be shown again.",
    generatedLink,
    generatedRole: parsed.data.role,
  };
}

export async function revokeInviteAction(
  _prevState: InviteFormState,
  formData: FormData,
): Promise<InviteFormState> {
  const parsed = revokeInviteSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    inviteId: formData.get("inviteId"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid invitation reference." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) return { status: "error", message: MESSAGES.forbidden };

  const { data: invite } = await supabase
    .from("workspace_invites")
    .select("id, role, revoked_at")
    .eq("id", parsed.data.inviteId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!invite) return { status: "error", message: MESSAGES.invalidLink };
  if (!canRevokeInvite(membership.role, invite.role)) {
    return { status: "error", message: MESSAGES.forbidden };
  }
  if (invite.revoked_at) {
    return { status: "error", message: MESSAGES.revoked };
  }

  const { error } = await supabase
    .from("workspace_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.inviteId)
    .eq("workspace_id", parsed.data.workspaceId)
    .is("revoked_at", null);

  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/team`);
  return { status: "success", message: "Invitation revoked." };
}

export async function acceptInviteAction(
  _prevState: InviteFormState,
  formData: FormData,
): Promise<InviteFormState> {
  const parsed = inviteTokenSchema.safeParse(formData.get("token"));
  if (!parsed.success) {
    return { status: "error", message: MESSAGES.invalidLink };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const tokenHash = hashInviteToken(parsed.data);
  const { data, error } = await supabase.rpc("accept_workspace_invite", {
    p_token_hash: tokenHash,
  });

  if (error || !data || data.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  const result = data[0];
  if (!result) return { status: "error", message: MESSAGES.generic };

  switch (result.status) {
    case "accepted":
    case "already_member":
      if (!result.workspace_id) return { status: "error", message: MESSAGES.generic };
      await setActiveWorkspaceCookie(result.workspace_id);
      revalidatePath("/", "layout");
      redirect(`/workspaces/${result.workspace_id}/dashboard`);
    case "expired":
      return { status: "error", message: MESSAGES.expired };
    case "used":
      return { status: "error", message: MESSAGES.used };
    case "revoked":
      return { status: "error", message: MESSAGES.revoked };
    default:
      return { status: "error", message: MESSAGES.invalidLink };
  }
}
