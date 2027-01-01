import {
  enabledModulesSchema,
  type TemplatePayload,
  type TemplateVisibility,
} from "@/features/templates/schemas";
import {
  getTemplateStats,
  normalizeTemplatePayload,
  type TemplateStats,
} from "@/features/templates/utils";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ProjectTemplateItem {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  category: string;
  visibility: TemplateVisibility;
  icon: string | null;
  color: string | null;
  usageCount: number;
  archivedAt: string | null;
  payload: TemplatePayload;
  stats: TemplateStats;
  createdBy: string | null;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
}

const TEMPLATE_SELECT =
  "id, workspace_id, name, description, category, visibility, icon, color, usage_count, archived_at, task_definitions, template_payload, created_by, created_at, updated_at, profiles(display_name)";

interface RawTemplateRow {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  category: string;
  visibility: TemplateVisibility;
  icon: string | null;
  color: string | null;
  usage_count: number;
  archived_at: string | null;
  task_definitions: unknown;
  template_payload: unknown;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  profiles: unknown;
}

function mapTemplateRow(row: RawTemplateRow): ProjectTemplateItem {
  const creator = row.profiles as { display_name: string } | null;
  const payload = normalizeTemplatePayload(row.template_payload, row.task_definitions);
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    description: row.description,
    category: row.category || "General",
    visibility: row.visibility === "private" ? "private" : "workspace",
    icon: row.icon,
    color: row.color,
    usageCount: row.usage_count ?? 0,
    archivedAt: row.archived_at,
    payload,
    stats: getTemplateStats(payload),
    createdBy: row.created_by,
    creatorName: creator?.display_name ?? "Former member",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Lists project templates visible to the current user inside workspaceId.
 * RLS guarantees private templates are returned strictly to their creator.
 */
export async function listWorkspaceTemplates(workspaceId: string): Promise<ProjectTemplateItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("project_templates")
    .select(TEMPLATE_SELECT)
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false })
    .limit(200);

  if (error || !data) {
    if (error) {
      console.error("[templates] failed to list templates", { code: error.code });
    }
    return [];
  }
  return (data as unknown as RawTemplateRow[]).map(mapTemplateRow);
}

/**
 * Fetches a single project template scoped strictly to workspaceId.
 * RLS blocks other users' private templates so callers render a generic 404.
 */
export async function getWorkspaceTemplate(
  workspaceId: string,
  templateId: string,
): Promise<ProjectTemplateItem | null> {
  if (!uuidSchema.safeParse(workspaceId).success || !uuidSchema.safeParse(templateId).success) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("project_templates")
    .select(TEMPLATE_SELECT)
    .eq("workspace_id", workspaceId)
    .eq("id", templateId)
    .maybeSingle();

  if (error || !data) {
    if (error) {
      console.error("[templates] failed to load template", { code: error.code });
    }
    return null;
  }
  return mapTemplateRow(data as unknown as RawTemplateRow);
}

export type SnapshotProjectResult =
  | { ok: true; payload: TemplatePayload; color: string | null }
  | { ok: false; reason: "not_found" | "query_failed" };

/**
 * Captures the reusable structural snapshot of an existing project.
 * Explicitly excludes operational/private data: comments, discussions, activity history,
 * notifications, attachments, time entries, saved views, emails, and credentials.
 */
export async function snapshotProjectStructure(params: {
  workspaceId: string;
  projectId: string;
  includeAssignees: boolean;
  includeDates: boolean;
  includeMilestones: boolean;
  includeDependencies: boolean;
}): Promise<SnapshotProjectResult> {
  const { workspaceId, projectId } = params;
  if (!uuidSchema.safeParse(workspaceId).success || !uuidSchema.safeParse(projectId).success) {
    return { ok: false, reason: "not_found" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, reason: "query_failed" };

  const [projectRes, listsRes, milestonesRes, tasksRes, depsRes, membersRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, description, color, enabled_modules")
      .eq("workspace_id", workspaceId)
      .eq("id", projectId)
      .maybeSingle(),
    supabase
      .from("task_lists")
      .select("id, name, description, position")
      .eq("workspace_id", workspaceId)
      .eq("project_id", projectId)
      .order("position", { ascending: true })
      .limit(100),
    params.includeMilestones
      ? supabase
          .from("milestones")
          .select("id, title, description, due_date")
          .eq("workspace_id", workspaceId)
          .eq("project_id", projectId)
          .order("due_date", { ascending: true })
          .limit(200)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("tasks")
      .select(
        "id, list_id, milestone_id, parent_task_id, title, description, status, priority, position, start_date, due_date, assignee_id",
      )
      .eq("workspace_id", workspaceId)
      .eq("project_id", projectId)
      .order("position", { ascending: true })
      .limit(500),
    params.includeDependencies
      ? supabase
          .from("task_dependencies")
          .select("predecessor_task_id, successor_task_id")
          .eq("workspace_id", workspaceId)
          .eq("project_id", projectId)
          .limit(500)
      : Promise.resolve({ data: [], error: null }),
    params.includeAssignees
      ? supabase
          .from("workspace_members")
          .select("user_id")
          .eq("workspace_id", workspaceId)
          .limit(200)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (projectRes.error) {
    console.error("[templates] snapshot project query failed", { code: projectRes.error.code });
    return { ok: false, reason: "query_failed" };
  }
  if (!projectRes.data) return { ok: false, reason: "not_found" };

  const subError =
    listsRes.error ??
    milestonesRes.error ??
    tasksRes.error ??
    depsRes.error ??
    membersRes.error;
  if (subError) {
    console.error("[templates] snapshot sub-query failed", { code: subError.code });
    return { ok: false, reason: "query_failed" };
  }

  const validMemberIds = new Set((membersRes.data ?? []).map((m) => m.user_id));

  const listKeyById = new Map<string, string>();
  const taskLists = (listsRes.data ?? []).map((row, idx) => {
    const key = `list_${idx + 1}`;
    listKeyById.set(row.id, key);
    return {
      key,
      name: row.name,
      description: row.description,
      position: row.position,
    };
  });

  const milestoneKeyById = new Map<string, string>();
  const milestones = params.includeMilestones
    ? (milestonesRes.data ?? []).map((row, idx) => {
        const key = `ms_${idx + 1}`;
        milestoneKeyById.set(row.id, key);
        return {
          key,
          title: row.title,
          description: row.description,
          dueDate: params.includeDates ? row.due_date : null,
        };
      })
    : [];

  const taskRows = tasksRes.data ?? [];
  const taskKeyById = new Map<string, string>();
  taskRows.forEach((row, idx) => {
    taskKeyById.set(row.id, `task_${idx + 1}`);
  });

  const tasks = taskRows.map((row) => ({
    key: taskKeyById.get(row.id)!,
    listKey: row.list_id ? (listKeyById.get(row.list_id) ?? null) : null,
    milestoneKey:
      params.includeMilestones && row.milestone_id
        ? (milestoneKeyById.get(row.milestone_id) ?? null)
        : null,
    parentKey: row.parent_task_id ? (taskKeyById.get(row.parent_task_id) ?? null) : null,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    position: row.position,
    startDate: params.includeDates ? (row.start_date ?? null) : null,
    dueDate: params.includeDates ? (row.due_date ?? null) : null,
    assigneeId:
      params.includeAssignees && row.assignee_id && validMemberIds.has(row.assignee_id)
        ? row.assignee_id
        : null,
  }));

  const dependencies = params.includeDependencies
    ? (depsRes.data ?? [])
        .map((row) => {
          const predecessorKey = taskKeyById.get(row.predecessor_task_id);
          const successorKey = taskKeyById.get(row.successor_task_id);
          if (!predecessorKey || !successorKey || predecessorKey === successorKey) return null;
          return { predecessorKey, successorKey };
        })
        .filter((d): d is { predecessorKey: string; successorKey: string } => d !== null)
    : [];

  const parsedModules = enabledModulesSchema.safeParse(projectRes.data.enabled_modules);
  const enabledModules = parsedModules.success
    ? parsedModules.data
    : { tasks: true, kanban: true, calendar: true, discussions: true };

  return {
    ok: true,
    color: projectRes.data.color ?? null,
    payload: {
      version: 1,
      projectDescription: projectRes.data.description ?? null,
      enabledModules,
      taskLists,
      tasks,
      milestones,
      dependencies,
    },
  };
}
