"use server";

import { revalidatePath } from "next/cache";
import { extractFieldErrors } from "@/features/auth/schemas";
import {
  createTaskSchema,
  deleteTaskSchema,
  moveTaskSchema,
  updateTaskOwnerFieldsSchema,
  updateTaskSchema,
} from "@/features/tasks/schemas";
import { computeNextPosition } from "@/features/tasks/utils";
import {
  canCreateTask,
  canDeleteTask,
  canEditTask,
  canManageTaskPlanning,
} from "@/lib/auth/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

export interface TaskFormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  notFound: "Task or project not found.",
  archived: "This project is archived and read-only. Restore it to modify tasks.",
  invalidAssignee: "Selected assignee is not a member of this workspace.",
  ownerOnlyFields:
    "Only workspace owners can change task assignee, priority, start date, or due date.",
  invalidDateRange: "Due date cannot be before start date.",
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

async function isWorkspaceMember(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  return !error && Boolean(data);
}

function revalidateTaskViews(workspaceId: string, projectId: string) {
  revalidatePath(`/workspaces/${workspaceId}/dashboard`);
  revalidatePath(`/workspaces/${workspaceId}/tasks`);
  revalidatePath(`/workspaces/${workspaceId}/projects/${projectId}`);
  revalidatePath(`/workspaces/${workspaceId}/projects/${projectId}/calendar`);
  revalidatePath(`/workspaces/${workspaceId}/calendar`);
  revalidatePath(`/workspaces/${workspaceId}/reports`);
}

export async function createTaskAction(
  _prevState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const parsed = createTaskSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    description: formData.get("description") ?? undefined,
    status: formData.get("status") ?? "todo",
    priority: formData.get("priority") ?? "medium",
    assigneeId: formData.get("assigneeId") ?? undefined,
    startDate: formData.get("startDate") ?? undefined,
    dueDate: formData.get("dueDate") ?? undefined,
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

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canCreateTask(role)) return { status: "error", message: MESSAGES.forbidden };

  const setsOwnerOnlyFields =
    parsed.data.assigneeId !== null ||
    parsed.data.startDate !== null ||
    parsed.data.dueDate !== null ||
    parsed.data.priority !== "medium";
  if (setsOwnerOnlyFields && !canManageTaskPlanning(role)) {
    return { status: "error", message: MESSAGES.ownerOnlyFields };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id, status")
    .eq("id", parsed.data.projectId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!project) return { status: "error", message: MESSAGES.notFound };
  if (project.status === "archived") return { status: "error", message: MESSAGES.archived };

  if (parsed.data.assigneeId) {
    const valid = await isWorkspaceMember(
      supabase,
      parsed.data.workspaceId,
      parsed.data.assigneeId,
    );
    if (!valid) return { status: "error", message: MESSAGES.invalidAssignee };
  }

  const { data: existingPositions } = await supabase
    .from("tasks")
    .select("position")
    .eq("project_id", parsed.data.projectId)
    .eq("status", parsed.data.status)
    .order("position", { ascending: false })
    .limit(1);

  const nextPosition = computeNextPosition((existingPositions ?? []).map((r) => r.position));

  const { error } = await supabase.from("tasks").insert({
    workspace_id: parsed.data.workspaceId,
    project_id: parsed.data.projectId,
    title: parsed.data.title,
    description: parsed.data.description,
    status: parsed.data.status,
    priority: parsed.data.priority,
    position: nextPosition,
    assignee_id: parsed.data.assigneeId,
    start_date: parsed.data.startDate,
    due_date: parsed.data.dueDate,
    created_by: user.id,
  });

  if (error) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTaskViews(parsed.data.workspaceId, parsed.data.projectId);
  return { status: "success", message: "Task created." };
}

export async function updateTaskAction(
  _prevState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const parsed = updateTaskSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    taskId: formData.get("taskId"),
    title: formData.get("title"),
    description: formData.get("description") ?? undefined,
    status: formData.get("status"),
    priority: formData.has("priority") ? formData.get("priority") : undefined,
    assigneeId: formData.has("assigneeId") ? formData.get("assigneeId") : undefined,
    startDate: formData.has("startDate") ? formData.get("startDate") : undefined,
    dueDate: formData.has("dueDate") ? formData.get("dueDate") : undefined,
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

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canEditTask(role)) return { status: "error", message: MESSAGES.forbidden };

  const { data: task } = await supabase
    .from("tasks")
    .select("id, project_id, priority, assignee_id, start_date, due_date, projects(status)")
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!task) return { status: "error", message: MESSAGES.notFound };
  const project = task.projects as unknown as { status: string } | null;
  if (project?.status === "archived") return { status: "error", message: MESSAGES.archived };

  const existingStartDate = (task as { start_date?: string | null }).start_date ?? null;
  const allowOwnerFields = canManageTaskPlanning(role);
  if (!allowOwnerFields) {
    const triesPriorityChange =
      parsed.data.priority !== undefined && parsed.data.priority !== task.priority;
    const triesAssigneeChange =
      parsed.data.assigneeId !== undefined && parsed.data.assigneeId !== task.assignee_id;
    const triesStartDateChange =
      parsed.data.startDate !== undefined && parsed.data.startDate !== existingStartDate;
    const triesDueDateChange =
      parsed.data.dueDate !== undefined && parsed.data.dueDate !== task.due_date;

    if (triesPriorityChange || triesAssigneeChange || triesStartDateChange || triesDueDateChange) {
      return { status: "error", message: MESSAGES.ownerOnlyFields };
    }
  }

  const updatePatch: {
    title: string;
    description: string | null;
    status: TaskStatus;
    priority?: TaskPriority;
    assignee_id?: string | null;
    start_date?: string | null;
    due_date?: string | null;
  } = {
    title: parsed.data.title,
    description: parsed.data.description,
    status: parsed.data.status,
  };

  if (allowOwnerFields) {
    const nextStartDate =
      parsed.data.startDate !== undefined ? parsed.data.startDate : existingStartDate;
    const nextDueDate = parsed.data.dueDate !== undefined ? parsed.data.dueDate : task.due_date;
    if (nextStartDate && nextDueDate && nextStartDate > nextDueDate) {
      return {
        status: "error",
        message: MESSAGES.invalidDateRange,
        fieldErrors: { dueDate: MESSAGES.invalidDateRange },
      };
    }

    if (parsed.data.priority !== undefined) {
      updatePatch.priority = parsed.data.priority;
    }
    if (parsed.data.assigneeId !== undefined) {
      if (parsed.data.assigneeId) {
        const valid = await isWorkspaceMember(
          supabase,
          parsed.data.workspaceId,
          parsed.data.assigneeId,
        );
        if (!valid) return { status: "error", message: MESSAGES.invalidAssignee };
      }
      updatePatch.assignee_id = parsed.data.assigneeId;
    }
    if (parsed.data.startDate !== undefined) {
      updatePatch.start_date = parsed.data.startDate;
    }
    if (parsed.data.dueDate !== undefined) {
      updatePatch.due_date = parsed.data.dueDate;
    }
  }

  const { data: updated, error } = await supabase
    .from("tasks")
    .update(updatePatch)
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: MESSAGES.generic };
  if (!updated || updated.length === 0) return { status: "error", message: MESSAGES.forbidden };

  revalidateTaskViews(parsed.data.workspaceId, task.project_id);
  return { status: "success", message: "Task updated." };
}

export async function updateTaskOwnerFieldsAction(input: {
  workspaceId: string;
  taskId: string;
  priority?: TaskPriority;
  assigneeId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
}): Promise<TaskFormState> {
  const parsed = updateTaskOwnerFieldsSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: "Invalid task update request." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canManageTaskPlanning(role)) {
    return { status: "error", message: MESSAGES.ownerOnlyFields };
  }

  const { data: task } = await supabase
    .from("tasks")
    .select("id, project_id, start_date, due_date, projects(status)")
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!task) return { status: "error", message: MESSAGES.notFound };
  const project = task.projects as unknown as { status: string } | null;
  if (project?.status === "archived") return { status: "error", message: MESSAGES.archived };

  const existingStartDate = (task as { start_date?: string | null }).start_date ?? null;
  const existingDueDate = (task as { due_date?: string | null }).due_date ?? null;
  const nextStartDate =
    parsed.data.startDate !== undefined ? parsed.data.startDate : existingStartDate;
  const nextDueDate = parsed.data.dueDate !== undefined ? parsed.data.dueDate : existingDueDate;
  if (nextStartDate && nextDueDate && nextStartDate > nextDueDate) {
    return { status: "error", message: MESSAGES.invalidDateRange };
  }

  const updatePatch: {
    priority?: TaskPriority;
    assignee_id?: string | null;
    start_date?: string | null;
    due_date?: string | null;
  } = {};

  if (parsed.data.priority !== undefined) {
    updatePatch.priority = parsed.data.priority;
  }
  if (parsed.data.assigneeId !== undefined) {
    if (parsed.data.assigneeId) {
      const valid = await isWorkspaceMember(
        supabase,
        parsed.data.workspaceId,
        parsed.data.assigneeId,
      );
      if (!valid) return { status: "error", message: MESSAGES.invalidAssignee };
    }
    updatePatch.assignee_id = parsed.data.assigneeId;
  }
  if (parsed.data.startDate !== undefined) {
    updatePatch.start_date = parsed.data.startDate;
  }
  if (parsed.data.dueDate !== undefined) {
    updatePatch.due_date = parsed.data.dueDate;
  }

  const { data: updated, error } = await supabase
    .from("tasks")
    .update(updatePatch)
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: MESSAGES.generic };
  if (!updated || updated.length === 0) return { status: "error", message: MESSAGES.forbidden };

  revalidateTaskViews(parsed.data.workspaceId, task.project_id);
  return { status: "success", message: "Task updated." };
}

export async function moveTaskAction(input: {
  workspaceId: string;
  taskId: string;
  status: TaskStatus;
  position?: number;
}): Promise<TaskFormState> {
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: "Invalid task move request." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canEditTask(role)) return { status: "error", message: MESSAGES.forbidden };

  const { data: task } = await supabase
    .from("tasks")
    .select("id, project_id, projects(status)")
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!task) return { status: "error", message: MESSAGES.notFound };
  const project = task.projects as unknown as { status: string } | null;
  if (project?.status === "archived") return { status: "error", message: MESSAGES.archived };

  let targetPosition = parsed.data.position;
  if (targetPosition === undefined) {
    const { data: existingPositions } = await supabase
      .from("tasks")
      .select("position")
      .eq("project_id", task.project_id)
      .eq("status", parsed.data.status)
      .order("position", { ascending: false })
      .limit(1);
    targetPosition = computeNextPosition((existingPositions ?? []).map((r) => r.position));
  }

  const { data: moved, error } = await supabase
    .from("tasks")
    .update({ status: parsed.data.status, position: targetPosition })
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: MESSAGES.generic };
  if (!moved || moved.length === 0) return { status: "error", message: MESSAGES.forbidden };

  revalidateTaskViews(parsed.data.workspaceId, task.project_id);
  return { status: "success", message: "Task moved." };
}

export async function deleteTaskAction(
  _prevState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const parsed = deleteTaskSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    taskId: formData.get("taskId"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid task reference." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const { data: task } = await supabase
    .from("tasks")
    .select("id, project_id, created_by, projects(status)")
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .maybeSingle();

  if (!task) return { status: "error", message: MESSAGES.notFound };
  const project = task.projects as unknown as { status: string } | null;
  if (project?.status === "archived") return { status: "error", message: MESSAGES.archived };

  if (
    !canDeleteTask({
      actorRole: role,
      actorUserId: user.id,
      taskCreatedBy: task.created_by,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: deleted, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", parsed.data.taskId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: MESSAGES.generic };
  if (!deleted || deleted.length === 0) return { status: "error", message: MESSAGES.forbidden };

  revalidateTaskViews(parsed.data.workspaceId, task.project_id);
  return { status: "success", message: "Task deleted." };
}
