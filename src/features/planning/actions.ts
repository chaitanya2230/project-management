"use server";

import { revalidatePath } from "next/cache";
import {
  addDependencySchema,
  createMilestoneSchema,
  deleteMilestoneSchema,
  removeDependencySchema,
  updateMilestoneStatusSchema,
} from "@/features/planning/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface PlanningActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function createMilestoneAction(
  _prev: PlanningActionState,
  formData: FormData,
): Promise<PlanningActionState> {
  const parsed = createMilestoneSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    description: formData.get("description") ?? undefined,
    dueDate: formData.get("dueDate"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid milestone." };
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
    return { status: "error", message: "You do not have permission to create milestones." };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!project) return { status: "error", message: "Project not found." };
  if (project.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { error } = await supabase.from("milestones").insert({
    workspace_id: parsed.data.workspaceId,
    project_id: parsed.data.projectId,
    title: parsed.data.title,
    description: parsed.data.description,
    due_date: parsed.data.dueDate,
    created_by: user.id,
  });

  if (error) return { status: "error", message: "Could not create milestone." };

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/calendar`);
  revalidatePath(
    `/workspaces/${parsed.data.workspaceId}/projects/${parsed.data.projectId}/calendar`,
  );
  return { status: "success", message: "Milestone created." };
}

export async function updateMilestoneStatusAction(
  _prev: PlanningActionState,
  formData: FormData,
): Promise<PlanningActionState> {
  const parsed = updateMilestoneStatusSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    milestoneId: formData.get("milestoneId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid milestone update." };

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
    return { status: "error", message: "You do not have permission to update milestones." };
  }

  const { data: existingMs } = await supabase
    .from("milestones")
    .select("id, project_id, projects(status)")
    .eq("id", parsed.data.milestoneId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!existingMs) {
    return { status: "error", message: "Milestone not found or permission denied." };
  }
  const msProject = existingMs.projects as unknown as { status: string } | null;
  if (msProject?.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { data: updated, error } = await supabase
    .from("milestones")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.milestoneId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: "Could not update milestone." };
  if (!updated || updated.length === 0) {
    return { status: "error", message: "Milestone not found or permission denied." };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/calendar`);
  revalidatePath(
    `/workspaces/${parsed.data.workspaceId}/projects/${existingMs.project_id}/calendar`,
  );
  return { status: "success", message: "Milestone updated." };
}

export async function deleteMilestoneAction(
  _prev: PlanningActionState,
  formData: FormData,
): Promise<PlanningActionState> {
  const parsed = deleteMilestoneSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    milestoneId: formData.get("milestoneId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid milestone reference." };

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

  if (!member || (member.role !== "owner" && member.role !== "admin")) {
    return { status: "error", message: "Only owners and admins can delete milestones." };
  }

  const { data: existingMs } = await supabase
    .from("milestones")
    .select("id, project_id, projects(status)")
    .eq("id", parsed.data.milestoneId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!existingMs) {
    return { status: "error", message: "Milestone not found or permission denied." };
  }
  const msProject = existingMs.projects as unknown as { status: string } | null;
  if (msProject?.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { data: deleted, error } = await supabase
    .from("milestones")
    .delete()
    .eq("id", parsed.data.milestoneId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: "Could not delete milestone." };
  if (!deleted || deleted.length === 0) {
    return { status: "error", message: "Milestone not found or permission denied." };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/calendar`);
  revalidatePath(
    `/workspaces/${parsed.data.workspaceId}/projects/${existingMs.project_id}/calendar`,
  );
  return { status: "success", message: "Milestone deleted." };
}

export async function addDependencyAction(
  _prev: PlanningActionState,
  formData: FormData,
): Promise<PlanningActionState> {
  const parsed = addDependencySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    predecessorTaskId: formData.get("predecessorTaskId"),
    successorTaskId: formData.get("successorTaskId"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid dependency." };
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
    return { status: "error", message: "You do not have permission to add dependencies." };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("status")
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!project) return { status: "error", message: "Project not found." };
  if (project.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { error } = await supabase.from("task_dependencies").insert({
    workspace_id: parsed.data.workspaceId,
    project_id: parsed.data.projectId,
    predecessor_task_id: parsed.data.predecessorTaskId,
    successor_task_id: parsed.data.successorTaskId,
    dependency_type: "finish_to_start",
    created_by: user.id,
  });

  if (error) {
    if (error.code === "23514") {
      return {
        status: "error",
        message: "Circular or self-referencing dependency is not allowed.",
      };
    }
    return { status: "error", message: "Could not add dependency." };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects/${parsed.data.projectId}`);
  return { status: "success", message: "Dependency added." };
}

export async function removeDependencyAction(
  _prev: PlanningActionState,
  formData: FormData,
): Promise<PlanningActionState> {
  const parsed = removeDependencySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    dependencyId: formData.get("dependencyId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid dependency reference." };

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
    return { status: "error", message: "You do not have permission to remove dependencies." };
  }

  const { data: existingDep } = await supabase
    .from("task_dependencies")
    .select("id, project_id")
    .eq("id", parsed.data.dependencyId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!existingDep) {
    return { status: "error", message: "Dependency not found or permission denied." };
  }

  const { data: depProject } = await supabase
    .from("projects")
    .select("status")
    .eq("id", existingDep.project_id)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (depProject?.status === "archived") {
    return { status: "error", message: "This project is archived and read-only." };
  }

  const { data: deleted, error } = await supabase
    .from("task_dependencies")
    .delete()
    .eq("id", parsed.data.dependencyId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id, project_id");

  if (error) return { status: "error", message: "Could not remove dependency." };
  if (!deleted || deleted.length === 0) {
    return { status: "error", message: "Dependency not found or permission denied." };
  }

  const deletedProjectId = deleted[0]?.project_id;
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/calendar`);
  if (deletedProjectId) {
    revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects/${deletedProjectId}`);
    revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects/${deletedProjectId}/calendar`);
  }
  return { status: "success", message: "Dependency removed." };
}
