"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  createProjectSchema,
  deleteProjectSchema,
  setProjectStatusSchema,
  updateProjectSchema,
} from "@/features/projects/schemas";
import { canCreateProject, canDeleteProject, canEditProject } from "@/lib/auth/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/types/domain";

export interface ProjectFormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  notFound: "Project not found.",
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

export async function createProjectAction(
  _prevState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const rawDescription = formData.get("description");
  const parsed = createProjectSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    name: formData.get("name"),
    description: typeof rawDescription === "string" ? rawDescription : undefined,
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
  if (!role || !canCreateProject(role)) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({
      workspace_id: parsed.data.workspaceId,
      name: parsed.data.name,
      description: parsed.data.description,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/dashboard`);
  redirect(`/workspaces/${parsed.data.workspaceId}/projects/${data.id}`);
}

export async function updateProjectAction(
  _prevState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const rawDescription = formData.get("description");
  const parsed = updateProjectSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    name: formData.get("name"),
    description: typeof rawDescription === "string" ? rawDescription : undefined,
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
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const { data: project } = await supabase
    .from("projects")
    .select("id, created_by")
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!project) return { status: "error", message: MESSAGES.notFound };

  if (
    !canEditProject({
      actorRole: role,
      actorUserId: user.id,
      projectCreatedBy: project.created_by,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { error } = await supabase
    .from("projects")
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
    })
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId);

  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects/${parsed.data.projectId}`);
  return { status: "success", message: "Project updated." };
}

export async function setProjectStatusAction(
  _prevState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const parsed = setProjectStatusSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid project status update." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerWorkspaceRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const { data: project } = await supabase
    .from("projects")
    .select("id, created_by")
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!project) return { status: "error", message: MESSAGES.notFound };

  if (
    !canEditProject({
      actorRole: role,
      actorUserId: user.id,
      projectCreatedBy: project.created_by,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { error } = await supabase
    .from("projects")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId);

  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects/${parsed.data.projectId}`);
  return {
    status: "success",
    message: parsed.data.status === "archived" ? "Project archived." : "Project restored.",
  };
}

export async function deleteProjectAction(
  _prevState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const parsed = deleteProjectSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    confirmName: formData.get("confirmName"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please confirm the project name before deleting.",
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
  if (!role || !canDeleteProject(role)) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!project) return { status: "error", message: MESSAGES.notFound };

  if (parsed.data.confirmName !== project.name) {
    return {
      status: "error",
      message: "Entered name does not match the project name.",
      fieldErrors: { confirmName: "Type the exact project name to confirm deletion." },
    };
  }

  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId);

  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/dashboard`);
  redirect(`/workspaces/${parsed.data.workspaceId}/projects`);
}
