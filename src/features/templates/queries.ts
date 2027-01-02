import {
  BUILT_IN_PROJECT_TEMPLATES,
  type BuiltInTemplateDefinition,
} from "@/features/templates/built-in-templates";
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
  workspaceId: string | null;
  name: string;
  description: string | null;
  category: string;
  visibility: TemplateVisibility;
  icon: string | null;
  color: string | null;
  isSystem: boolean;
  slug: string | null;
  templateVersion: number;
  isFeatured: boolean;
  tags: string[];
  estimatedDuration: string | null;
  /** True only when the global system catalog is served before migration 000013 is applied. */
  pendingDbSeed?: boolean;
  usageCount: number;
  archivedAt: string | null;
  payload: TemplatePayload;
  stats: TemplateStats;
  createdBy: string | null;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
}

const TEMPLATE_SELECT_V2 =
  "id, workspace_id, name, description, category, visibility, icon, color, is_system, slug, template_version, is_featured, tags, estimated_duration, usage_count, archived_at, task_definitions, template_payload, created_by, created_at, updated_at, profiles(display_name)";

const TEMPLATE_SELECT_LEGACY =
  "id, workspace_id, name, description, category, visibility, icon, color, usage_count, archived_at, task_definitions, template_payload, created_by, created_at, updated_at, profiles(display_name)";

interface RawTemplateRow {
  id: string;
  workspace_id: string | null;
  name: string;
  description: string | null;
  category: string;
  visibility: TemplateVisibility;
  icon: string | null;
  color: string | null;
  is_system?: boolean;
  slug?: string | null;
  template_version?: number;
  is_featured?: boolean;
  tags?: string[] | null;
  estimated_duration?: string | null;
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
  const isSystem = Boolean(row.is_system);
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    description: row.description,
    category: row.category || "General",
    visibility: row.visibility === "private" ? "private" : "workspace",
    icon: row.icon,
    color: row.color,
    isSystem,
    slug: row.slug ?? null,
    templateVersion: row.template_version ?? 1,
    isFeatured: Boolean(row.is_featured),
    tags: Array.isArray(row.tags) ? row.tags : [],
    estimatedDuration: row.estimated_duration ?? payload.estimatedDuration ?? null,
    usageCount: row.usage_count ?? 0,
    archivedAt: row.archived_at,
    payload,
    stats: getTemplateStats(payload),
    createdBy: row.created_by,
    creatorName: isSystem ? "TeamBoard" : (creator?.display_name ?? "Former member"),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapBuiltInFallback(tpl: BuiltInTemplateDefinition): ProjectTemplateItem {
  return {
    id: `builtin:${tpl.slug}`,
    workspaceId: null,
    name: tpl.name,
    description: tpl.description,
    category: tpl.category,
    visibility: "workspace",
    icon: tpl.icon,
    color: tpl.color,
    isSystem: true,
    slug: tpl.slug,
    templateVersion: tpl.templateVersion,
    isFeatured: tpl.isFeatured,
    tags: tpl.tags,
    estimatedDuration: tpl.estimatedDuration,
    pendingDbSeed: true,
    usageCount: 0,
    archivedAt: null,
    payload: tpl.payload,
    stats: getTemplateStats(tpl.payload),
    createdBy: null,
    creatorName: "TeamBoard",
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
  };
}

/**
 * Lists built-in system templates plus project templates visible to the current user inside workspaceId.
 * RLS guarantees private templates are returned strictly to their creator.
 * Gracefully falls back to the typed built-in catalog if migration 000013 has not yet been applied.
 */
export async function listWorkspaceTemplates(workspaceId: string): Promise<ProjectTemplateItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const primary = await supabase
    .from("project_templates")
    .select(TEMPLATE_SELECT_V2)
    .or(`workspace_id.eq.${workspaceId},and(is_system.eq.true,workspace_id.is.null)`)
    .order("is_system", { ascending: false })
    .order("is_featured", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(200);

  if (!primary.error && primary.data) {
    const mapped = (primary.data as unknown as RawTemplateRow[]).map(mapTemplateRow);
    // If migration columns exist but seed rows were not inserted yet, surface read-only fallback previews.
    const existingSlugs = new Set(mapped.filter((t) => t.isSystem && t.slug).map((t) => t.slug!));
    const missing = BUILT_IN_PROJECT_TEMPLATES.filter((b) => !existingSlugs.has(b.slug)).map(
      mapBuiltInFallback,
    );
    return [...mapped, ...missing];
  }

  if (primary.error?.code === "42703") {
    const legacy = await supabase
      .from("project_templates")
      .select(TEMPLATE_SELECT_LEGACY)
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false })
      .limit(200);

    if (legacy.error) {
      console.error("[templates] failed to list legacy templates", { code: legacy.error.code });
      return BUILT_IN_PROJECT_TEMPLATES.map(mapBuiltInFallback);
    }

    return [
      ...BUILT_IN_PROJECT_TEMPLATES.map(mapBuiltInFallback),
      ...(legacy.data as unknown as RawTemplateRow[]).map(mapTemplateRow),
    ];
  }

  console.error("[templates] failed to list templates", { code: primary.error?.code });
  return [];
}

/**
 * Returns recently used template IDs in the current workspace (best-effort from project_template_runs).
 */
export async function listRecentlyUsedTemplateIds(workspaceId: string): Promise<string[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("project_template_runs")
    .select("template_id, created_at")
    .eq("workspace_id", workspaceId)
    .not("template_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error || !data) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const row of data) {
    if (row.template_id && !seen.has(row.template_id)) {
      seen.add(row.template_id);
      ids.push(row.template_id);
      if (ids.length >= 4) break;
    }
  }
  return ids;
}

/**
 * Fetches a single global system template or workspace-scoped template.
 * RLS blocks other users' private templates so callers render a generic 404.
 */
export async function getWorkspaceTemplate(
  workspaceId: string,
  templateId: string,
): Promise<ProjectTemplateItem | null> {
  if (!uuidSchema.safeParse(workspaceId).success) return null;

  if (templateId.startsWith("builtin:")) {
    const slug = templateId.slice("builtin:".length);
    const match = BUILT_IN_PROJECT_TEMPLATES.find((t) => t.slug === slug);
    return match ? mapBuiltInFallback(match) : null;
  }

  if (!uuidSchema.safeParse(templateId).success) return null;

  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const primary = await supabase
    .from("project_templates")
    .select(TEMPLATE_SELECT_V2)
    .eq("id", templateId)
    .or(`workspace_id.eq.${workspaceId},and(is_system.eq.true,workspace_id.is.null)`)
    .maybeSingle();

  if (!primary.error) {
    return primary.data ? mapTemplateRow(primary.data as unknown as RawTemplateRow) : null;
  }

  if (primary.error.code === "42703") {
    const legacy = await supabase
      .from("project_templates")
      .select(TEMPLATE_SELECT_LEGACY)
      .eq("workspace_id", workspaceId)
      .eq("id", templateId)
      .maybeSingle();

    if (legacy.error || !legacy.data) {
      if (legacy.error) {
        console.error("[templates] failed to load legacy template", { code: legacy.error.code });
      }
      return null;
    }
    return mapTemplateRow(legacy.data as unknown as RawTemplateRow);
  }

  console.error("[templates] failed to load template", { code: primary.error.code });
  return null;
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
