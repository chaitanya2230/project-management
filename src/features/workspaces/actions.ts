"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  clearActiveWorkspaceCookie,
  setActiveWorkspaceCookie,
} from "@/features/workspaces/cookies";
import {
  createWorkspaceSchema,
  deleteWorkspaceSchema,
  removeMemberSchema,
  slugifyWorkspaceName,
  switchWorkspaceSchema,
  transferOwnershipSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
} from "@/features/workspaces/schemas";
import {
  canChangeMemberRole,
  canDeleteWorkspace,
  canRemoveMember,
  canTransferOwnership,
  canUpdateWorkspace,
} from "@/lib/auth/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/types/domain";

export interface WorkspaceFormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  notFound: "Workspace or member not found.",
  lastOwner: "A workspace must keep at least one owner. Transfer ownership first.",
  slugTaken: "That workspace URL slug is already in use. Choose another slug.",
  generic: "Something went wrong. Please try again.",
} as const;

async function getCallerWorkspaceRole(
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

export async function createWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const rawSlug = formData.get("slug");
  const parsed = createWorkspaceSchema.safeParse({
    name: formData.get("name"),
    slug: typeof rawSlug === "string" && rawSlug.trim() !== "" ? rawSlug : undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const baseSlug = parsed.data.slug ?? slugifyWorkspaceName(parsed.data.name);
  let candidateSlug = baseSlug;

  // Retry slug collision up to 3 times when slug was auto-generated.
  let createdId: string | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase.rpc("create_workspace", {
      p_name: parsed.data.name,
      p_slug: candidateSlug,
    });

    if (!error && data?.id) {
      createdId = data.id;
      break;
    }

    if (error?.code === "23505") {
      if (parsed.data.slug) {
        return {
          status: "error",
          message: MESSAGES.slugTaken,
          fieldErrors: { slug: MESSAGES.slugTaken },
        };
      }
      const suffix = randomBytes(3).toString("hex");
      candidateSlug = `${baseSlug.slice(0, 56)}-${suffix}`;
      continue;
    }

    return { status: "error", message: MESSAGES.generic };
  }

  if (!createdId) {
    return { status: "error", message: MESSAGES.generic };
  }

  await setActiveWorkspaceCookie(createdId);
  revalidatePath("/", "layout");
  redirect(`/workspaces/${createdId}/dashboard`);
}

export async function switchWorkspaceAction(workspaceId: string): Promise<void> {
  const parsed = switchWorkspaceSchema.safeParse({ workspaceId });
  if (!parsed.success) {
    redirect("/workspaces/new");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/login?error=config_required");

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) redirect("/login");

  const role = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) {
    // Do not switch cookie or leak existence for unauthorized workspace IDs.
    await clearActiveWorkspaceCookie();
    redirect("/dashboard");
  }

  await setActiveWorkspaceCookie(parsed.data.workspaceId);
  revalidatePath("/", "layout");
  redirect(`/workspaces/${parsed.data.workspaceId}/dashboard`);
}

export async function updateWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const parsed = updateWorkspaceSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    name: formData.get("name"),
    slug: formData.get("slug"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canUpdateWorkspace(role)) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { error } = await supabase
    .from("workspaces")
    .update({
      name: parsed.data.name,
      slug: parsed.data.slug,
    })
    .eq("id", parsed.data.workspaceId);

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message: MESSAGES.slugTaken,
        fieldErrors: { slug: MESSAGES.slugTaken },
      };
    }
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}`, "layout");
  revalidatePath("/", "layout");
  return { status: "success", message: "Workspace settings updated." };
}

export async function deleteWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const parsed = deleteWorkspaceSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    confirmName: formData.get("confirmName"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please confirm the workspace name before deleting.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canDeleteWorkspace(role)) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: ws } = await supabase
    .from("workspaces")
    .select("name")
    .eq("id", parsed.data.workspaceId)
    .maybeSingle();

  if (!ws) return { status: "error", message: MESSAGES.notFound };
  if (parsed.data.confirmName !== ws.name) {
    return {
      status: "error",
      message: "Entered name does not match the workspace name.",
      fieldErrors: { confirmName: "Type the exact workspace name to confirm deletion." },
    };
  }

  const { error } = await supabase.from("workspaces").delete().eq("id", parsed.data.workspaceId);
  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  await clearActiveWorkspaceCookie();
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function updateMemberRoleAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const parsed = updateMemberRoleSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    userId: formData.get("userId"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid role update request." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const actorRole = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!actorRole) return { status: "error", message: MESSAGES.forbidden };

  const isSelf = parsed.data.userId === user.id;
  const { data: targetMember } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", parsed.data.userId)
    .maybeSingle();

  if (!targetMember) return { status: "error", message: MESSAGES.notFound };

  if (
    !canChangeMemberRole({
      actorRole,
      targetCurrentRole: targetMember.role,
      targetNewRole: parsed.data.role,
      isSelf,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { error } = await supabase
    .from("workspace_members")
    .update({ role: parsed.data.role })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", parsed.data.userId);

  if (error) {
    if (error.code === "23514") {
      return { status: "error", message: MESSAGES.lastOwner };
    }
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/team`);
  return { status: "success", message: "Member role updated." };
}

export async function removeMemberAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const parsed = removeMemberSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    userId: formData.get("userId"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid member removal request." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const actorRole = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!actorRole) return { status: "error", message: MESSAGES.forbidden };

  const { data: targetMember } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", parsed.data.userId)
    .maybeSingle();

  if (!targetMember) return { status: "error", message: MESSAGES.notFound };

  const { count: ownerCount } = await supabase
    .from("workspace_members")
    .select("user_id", { count: "exact", head: true })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("role", "owner");

  const isSelf = parsed.data.userId === user.id;
  if (
    !canRemoveMember({
      actorRole,
      targetRole: targetMember.role,
      isSelf,
      ownerCount: ownerCount ?? 0,
    })
  ) {
    if (targetMember.role === "owner" && (ownerCount ?? 0) <= 1) {
      return { status: "error", message: MESSAGES.lastOwner };
    }
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { error } = await supabase
    .from("workspace_members")
    .delete()
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", parsed.data.userId);

  if (error) {
    if (error.code === "23514") {
      return { status: "error", message: MESSAGES.lastOwner };
    }
    return { status: "error", message: MESSAGES.generic };
  }

  if (isSelf) {
    await clearActiveWorkspaceCookie();
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/team`);
  return { status: "success", message: "Member removed from workspace." };
}

export async function transferOwnershipAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const parsed = transferOwnershipSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    newOwnerId: formData.get("newOwnerId"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Select a valid member to transfer ownership." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const actorRole = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!actorRole || !canTransferOwnership(actorRole)) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  if (parsed.data.newOwnerId === user.id) {
    return { status: "error", message: "Choose a different workspace member." };
  }

  const { error } = await supabase.rpc("transfer_workspace_ownership", {
    p_workspace_id: parsed.data.workspaceId,
    p_new_owner_id: parsed.data.newOwnerId,
  });

  if (error) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}`, "layout");
  return {
    status: "success",
    message: "Ownership transferred. Your role is now Admin.",
  };
}
