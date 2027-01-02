"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { extractFieldErrors } from "@/features/auth/schemas";
import { BUILT_IN_PROJECT_TEMPLATES } from "@/features/templates/built-in-templates";
import { snapshotProjectStructure } from "@/features/templates/queries";
import {
  createBlankTemplateSchema,
  createProjectFromTemplateInputSchema,
  createTemplateFromProjectSchema,
  deleteTemplateSchema,
  duplicateTemplateSchema,
  setTemplateArchivedSchema,
  updateTemplateSchema,
  type TemplatePayload,
} from "@/features/templates/schemas";
import {
  buildProjectStructureFromTemplate,
  buildTaskDefinitionsMirror,
  EMPTY_TEMPLATE_PAYLOAD,
  normalizeTemplatePayload,
} from "@/features/templates/utils";
import {
  canCreateProject,
  canCreateTemplate,
  canDeleteTemplate,
  canEditTemplate,
  canUseTemplate,
} from "@/lib/auth/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database";
import type { WorkspaceRole } from "@/types/domain";

export interface TemplateActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  templateId?: string;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  notFound: "Template not found.",
  projectNotFound: "Project not found.",
  archivedTemplate: "Archived templates cannot be used to create new projects.",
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

async function fetchTemplateForWrite(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  workspaceId: string,
  templateId: string,
): Promise<{
  id: string;
  created_by: string | null;
  visibility: "private" | "workspace";
  is_system: boolean;
} | null> {
  const primary = await supabase
    .from("project_templates")
    .select("id, created_by, visibility, is_system")
    .eq("workspace_id", workspaceId)
    .eq("id", templateId)
    .maybeSingle();

  if (!primary.error) {
    return primary.data
      ? {
          id: primary.data.id,
          created_by: primary.data.created_by,
          visibility: primary.data.visibility,
          is_system: Boolean(primary.data.is_system),
        }
      : null;
  }

  if (primary.error.code === "42703") {
    const legacy = await supabase
      .from("project_templates")
      .select("id, created_by, visibility")
      .eq("workspace_id", workspaceId)
      .eq("id", templateId)
      .maybeSingle();
    if (legacy.error || !legacy.data) return null;
    return {
      id: legacy.data.id,
      created_by: legacy.data.created_by,
      visibility: legacy.data.visibility,
      is_system: false,
    };
  }

  console.error("[templates] failed to fetch template for write", { code: primary.error.code });
  return null;
}

function revalidateTemplatePaths(workspaceId: string, templateId?: string) {
  revalidatePath(`/workspaces/${workspaceId}/templates`);
  if (templateId) {
    revalidatePath(`/workspaces/${workspaceId}/templates/${templateId}`);
  }
}

export async function createBlankTemplateAction(
  _prev: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = createBlankTemplateSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    name: formData.get("name"),
    description: formData.get("description") ?? undefined,
    category: formData.get("category") ?? "General",
    visibility: formData.get("visibility") ?? "workspace",
    color: formData.get("color") ?? undefined,
    icon: formData.get("icon") ?? undefined,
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
  if (!role || !canCreateTemplate(role)) return { status: "error", message: MESSAGES.forbidden };

  const payload: TemplatePayload = {
    ...EMPTY_TEMPLATE_PAYLOAD,
    projectDescription: parsed.data.description,
  };

  const { data, error } = await supabase
    .from("project_templates")
    .insert({
      workspace_id: parsed.data.workspaceId,
      name: parsed.data.name,
      description: parsed.data.description,
      category: parsed.data.category,
      visibility: parsed.data.visibility,
      color: parsed.data.color,
      icon: parsed.data.icon,
      task_definitions: [] as unknown as Json,
      template_payload: payload as unknown as Json,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTemplatePaths(parsed.data.workspaceId, data.id);
  return { status: "success", message: "Template created.", templateId: data.id };
}

export async function createTemplateFromProjectAction(
  _prev: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = createTemplateFromProjectSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    name: formData.get("name"),
    description: formData.get("description") ?? undefined,
    category: formData.get("category") ?? "General",
    visibility: formData.get("visibility") ?? "workspace",
    color: formData.get("color") ?? undefined,
    includeAssignees: formData.get("includeAssignees") === "true",
    includeDates: formData.get("includeDates") === "true",
    includeMilestones: formData.get("includeMilestones") === "true",
    includeDependencies: formData.get("includeDependencies") === "true",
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
  if (!role || !canCreateTemplate(role)) return { status: "error", message: MESSAGES.forbidden };

  const snapshot = await snapshotProjectStructure({
    workspaceId: parsed.data.workspaceId,
    projectId: parsed.data.projectId,
    includeAssignees: parsed.data.includeAssignees,
    includeDates: parsed.data.includeDates,
    includeMilestones: parsed.data.includeMilestones,
    includeDependencies: parsed.data.includeDependencies,
  });

  if (!snapshot.ok) {
    return {
      status: "error",
      message:
        snapshot.reason === "not_found"
          ? MESSAGES.projectNotFound
          : "Could not read project structure to build this template. Please try again.",
    };
  }

  const mirror = buildTaskDefinitionsMirror(snapshot.payload.tasks);

  const { data, error } = await supabase
    .from("project_templates")
    .insert({
      workspace_id: parsed.data.workspaceId,
      name: parsed.data.name,
      description: parsed.data.description,
      category: parsed.data.category,
      visibility: parsed.data.visibility,
      color: parsed.data.color ?? snapshot.color,
      task_definitions: mirror as unknown as Json,
      template_payload: snapshot.payload as unknown as Json,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTemplatePaths(parsed.data.workspaceId, data.id);
  return {
    status: "success",
    message: "Template created from project.",
    templateId: data.id,
  };
}

export async function updateTemplateAction(
  _prev: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const rawPayload = formData.get("payloadJson");
  let parsedPayloadJson: unknown = undefined;
  if (typeof rawPayload === "string" && rawPayload.trim().length > 0) {
    try {
      parsedPayloadJson = JSON.parse(rawPayload);
    } catch {
      return { status: "error", message: "Template structure JSON is invalid." };
    }
  }

  const parsed = updateTemplateSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    templateId: formData.get("templateId"),
    name: formData.get("name"),
    description: formData.get("description") ?? undefined,
    category: formData.get("category") ?? "General",
    visibility: formData.get("visibility") ?? "workspace",
    color: formData.get("color") ?? undefined,
    payload: parsedPayloadJson,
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

  const existing = await fetchTemplateForWrite(
    supabase,
    parsed.data.workspaceId,
    parsed.data.templateId,
  );

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    existing.is_system ||
    !canEditTemplate({
      actorRole: role,
      actorUserId: user.id,
      templateCreatedBy: existing.created_by,
      visibility: existing.visibility,
      isSystem: existing.is_system,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  // Only the template creator can move a template into/out of private visibility.
  if (parsed.data.visibility === "private" && existing.created_by !== user.id) {
    return {
      status: "error",
      message: "Only the template creator can set visibility to Private.",
    };
  }

  const updateFields: Database["public"]["Tables"]["project_templates"]["Update"] = {
    name: parsed.data.name,
    description: parsed.data.description,
    category: parsed.data.category,
    visibility: parsed.data.visibility,
    color: parsed.data.color,
  };

  if (parsed.data.payload) {
    updateFields.template_payload = parsed.data.payload as unknown as Json;
    updateFields.task_definitions = buildTaskDefinitionsMirror(
      parsed.data.payload.tasks,
    ) as unknown as Json;
  }

  const { data: updated, error } = await supabase
    .from("project_templates")
    .update(updateFields)
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("id", parsed.data.templateId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTemplatePaths(parsed.data.workspaceId, parsed.data.templateId);
  return { status: "success", message: "Template updated.", templateId: parsed.data.templateId };
}

export async function duplicateTemplateAction(
  _prev: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = duplicateTemplateSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    templateId: formData.get("templateId"),
    name: formData.get("name") || undefined,
    visibility: formData.get("visibility") || undefined,
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid template reference." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canCreateTemplate(role)) return { status: "error", message: MESSAGES.forbidden };

  let source: {
    name: string;
    description: string | null;
    category: string;
    visibility: "private" | "workspace";
    icon: string | null;
    color: string | null;
    payload: TemplatePayload;
    isSystem: boolean;
  } | null = null;

  if (parsed.data.templateId.startsWith("builtin:")) {
    const slug = parsed.data.templateId.slice("builtin:".length);
    const builtIn = BUILT_IN_PROJECT_TEMPLATES.find((t) => t.slug === slug);
    if (!builtIn) return { status: "error", message: MESSAGES.notFound };
    source = {
      name: builtIn.name,
      description: builtIn.description,
      category: builtIn.category,
      visibility: "workspace",
      icon: builtIn.icon,
      color: builtIn.color,
      payload: builtIn.payload,
      isSystem: true,
    };
  } else {
    const primary = await supabase
      .from("project_templates")
      .select(
        "id, name, description, category, visibility, icon, color, is_system, task_definitions, template_payload, created_by",
      )
      .eq("id", parsed.data.templateId)
      .or(
        `workspace_id.eq.${parsed.data.workspaceId},and(is_system.eq.true,workspace_id.is.null)`,
      )
      .maybeSingle();

    const row =
      primary.error?.code === "42703"
        ? (
            await supabase
              .from("project_templates")
              .select(
                "id, name, description, category, visibility, icon, color, task_definitions, template_payload, created_by",
              )
              .eq("workspace_id", parsed.data.workspaceId)
              .eq("id", parsed.data.templateId)
              .maybeSingle()
          ).data
        : primary.data;

    if (!row) return { status: "error", message: MESSAGES.notFound };
    const isSystem = Boolean((row as { is_system?: boolean }).is_system);
    if (!isSystem && row.visibility === "private" && row.created_by !== user.id) {
      return { status: "error", message: MESSAGES.notFound };
    }
    source = {
      name: row.name,
      description: row.description,
      category: row.category,
      visibility: isSystem ? "workspace" : row.visibility,
      icon: row.icon,
      color: row.color,
      payload: normalizeTemplatePayload(row.template_payload, row.task_definitions),
      isSystem,
    };
  }

  const copyName = (parsed.data.name ?? `${source.name} (Copy)`).slice(0, 100);
  const payload = source.payload;

  const { data: created, error } = await supabase
    .from("project_templates")
    .insert({
      workspace_id: parsed.data.workspaceId,
      name: copyName,
      description: source.description,
      category: source.category,
      visibility: parsed.data.visibility ?? (source.isSystem ? "workspace" : source.visibility),
      icon: source.icon,
      color: source.color,
      task_definitions: buildTaskDefinitionsMirror(payload.tasks) as unknown as Json,
      template_payload: payload as unknown as Json,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTemplatePaths(parsed.data.workspaceId, created.id);
  return { status: "success", message: "Template duplicated.", templateId: created.id };
}

export async function setTemplateArchivedAction(
  _prev: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = setTemplateArchivedSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    templateId: formData.get("templateId"),
    archived: formData.get("archived") === "true",
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid template reference." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const existing = await fetchTemplateForWrite(
    supabase,
    parsed.data.workspaceId,
    parsed.data.templateId,
  );

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    existing.is_system ||
    !canEditTemplate({
      actorRole: role,
      actorUserId: user.id,
      templateCreatedBy: existing.created_by,
      visibility: existing.visibility,
      isSystem: existing.is_system,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: updated, error } = await supabase
    .from("project_templates")
    .update({ archived_at: parsed.data.archived ? new Date().toISOString() : null })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("id", parsed.data.templateId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTemplatePaths(parsed.data.workspaceId, parsed.data.templateId);
  return {
    status: "success",
    message: parsed.data.archived ? "Template archived." : "Template restored.",
  };
}

export async function deleteTemplateAction(
  _prev: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = deleteTemplateSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    templateId: formData.get("templateId"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid template reference." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const existing = await fetchTemplateForWrite(
    supabase,
    parsed.data.workspaceId,
    parsed.data.templateId,
  );

  if (!existing) return { status: "error", message: MESSAGES.notFound };

  if (
    existing.is_system ||
    !canDeleteTemplate({
      actorRole: role,
      actorUserId: user.id,
      templateCreatedBy: existing.created_by,
      visibility: existing.visibility,
      isSystem: existing.is_system,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: deleted, error } = await supabase
    .from("project_templates")
    .delete()
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("id", parsed.data.templateId)
    .select("id");

  if (error || !deleted || deleted.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateTemplatePaths(parsed.data.workspaceId);
  return { status: "success", message: "Template deleted. Existing projects were kept intact." };
}

export async function createProjectFromTemplateAction(
  input: unknown,
): Promise<TemplateActionState> {
  const parsed = createProjectFromTemplateInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please review your project settings.",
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
  if (!role || !canCreateProject(role)) return { status: "error", message: MESSAGES.forbidden };

  const primaryTemplate = await supabase
    .from("project_templates")
    .select(
      "id, workspace_id, is_system, visibility, created_by, archived_at, task_definitions, template_payload",
    )
    .eq("id", parsed.data.templateId)
    .or(
      `workspace_id.eq.${parsed.data.workspaceId},and(is_system.eq.true,workspace_id.is.null)`,
    )
    .maybeSingle();

  const template =
    primaryTemplate.error?.code === "42703"
      ? (
          await supabase
            .from("project_templates")
            .select(
              "id, workspace_id, visibility, created_by, archived_at, task_definitions, template_payload",
            )
            .eq("workspace_id", parsed.data.workspaceId)
            .eq("id", parsed.data.templateId)
            .maybeSingle()
        ).data
      : primaryTemplate.data;

  if (!template) return { status: "error", message: MESSAGES.notFound };

  const isSystem = Boolean((template as { is_system?: boolean }).is_system);
  if (
    !canUseTemplate({
      actorRole: role,
      actorUserId: user.id,
      templateCreatedBy: template.created_by,
      visibility: template.visibility,
      isArchived: Boolean(template.archived_at),
      isSystem,
    })
  ) {
    return {
      status: "error",
      message: template.archived_at ? MESSAGES.archivedTemplate : MESSAGES.notFound,
    };
  }

  const { data: members } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", parsed.data.workspaceId)
    .limit(200);
  const validMemberIds = new Set((members ?? []).map((m) => m.user_id));

  const payload = normalizeTemplatePayload(template.template_payload, template.task_definitions);
  const structure = buildProjectStructureFromTemplate({
    payload,
    includedTaskListKeys: parsed.data.includedTaskListKeys,
    includedTaskKeys: parsed.data.includedTaskKeys,
    includedMilestoneKeys: parsed.data.includedMilestoneKeys,
    includeDependencies: parsed.data.includeDependencies,
    dateOptions: {
      mode: parsed.data.dateMode,
      newStartDate: parsed.data.newStartDate,
      skipWeekends: parsed.data.skipWeekends,
      clearModeMilestoneDate: parsed.data.clearModeMilestoneDate,
    },
    assignmentMode: parsed.data.assignmentMode,
    validMemberIds,
  });

  const { data: rpcRows, error: rpcError } = await supabase.rpc("create_project_from_template", {
    p_workspace_id: parsed.data.workspaceId,
    p_template_id: parsed.data.templateId,
    p_idempotency_key: parsed.data.idempotencyKey,
    p_project_name: parsed.data.projectName,
    p_project_description: parsed.data.projectDescription,
    p_project_color: parsed.data.projectColor,
    p_enabled_modules: parsed.data.enabledModules as unknown as Json,
    p_task_lists: structure.taskLists as unknown as Json,
    p_milestones: structure.milestones as unknown as Json,
    p_tasks: structure.tasks as unknown as Json,
    p_dependencies: structure.dependencies as unknown as Json,
  });

  const createdProjectId = rpcRows?.[0]?.project_id;
  if (rpcError || !createdProjectId) {
    if (rpcError) {
      console.error("[templates] create_project_from_template failed", {
        code: rpcError.code,
        message: rpcError.message,
        details: rpcError.details,
        hint: rpcError.hint,
      });
      if (rpcError.code === "23514") {
        return {
          status: "error",
          message:
            "Template contains an invalid or circular task/subtask dependency. Edit the template and try again.",
        };
      }
      if (rpcError.code === "42501") {
        return { status: "error", message: MESSAGES.forbidden };
      }
      if (rpcError.code === "22023") {
        return {
          status: "error",
          message:
            "Template data is invalid or out of bounds (check dates, limits, and archived status).",
        };
      }
    }
    return { status: "error", message: MESSAGES.generic };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/projects`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/dashboard`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/tasks`);
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/calendar`);
  revalidateTemplatePaths(parsed.data.workspaceId, parsed.data.templateId);

  redirect(`/workspaces/${parsed.data.workspaceId}/projects/${createdProjectId}`);
}
