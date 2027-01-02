import { uuidSchema } from "@/features/workspaces/schemas";
import type { ParsedTaskFilters } from "@/features/tasks/schemas";
import { sortTasksByPriorityDesc, TASK_PAGE_SIZE, todayIsoDate } from "@/features/tasks/utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProjectStatus, TaskPriority, TaskStatus } from "@/types/domain";

export interface TaskItem {
  id: string;
  workspaceId: string;
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  assigneeId: string | null;
  assigneeName: string | null;
  startDate?: string | null;
  dueDate: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskCounts {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
}

const EMPTY_COUNTS: TaskCounts = { total: 0, todo: 0, inProgress: 0, done: 0, overdue: 0 };

function mapTaskRow(row: {
  id: string;
  workspace_id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  assignee_id: string | null;
  start_date?: string | null;
  due_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  projects: unknown;
  assignee: unknown;
}): TaskItem {
  const project = row.projects as { name: string; status: ProjectStatus } | null;
  const assignee = row.assignee as { display_name: string } | null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    projectName: project?.name ?? "Project",
    projectStatus: project?.status ?? "active",
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    position: row.position,
    assigneeId: row.assignee_id,
    assigneeName: assignee?.display_name ?? null,
    startDate: row.start_date ?? null,
    dueDate: row.due_date,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const TASK_SELECT =
  "id, workspace_id, project_id, title, description, status, priority, position, assignee_id, start_date, due_date, created_by, created_at, updated_at, projects(name, status), assignee:profiles!tasks_assignee_id_fkey(display_name)";

export async function listWorkspaceTasks(
  workspaceId: string,
  filters: ParsedTaskFilters,
  options?: { forcedProjectId?: string; pageSize?: number },
): Promise<{ items: TaskItem[]; total: number }> {
  if (!uuidSchema.safeParse(workspaceId).success) {
    return { items: [], total: 0 };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { items: [], total: 0 };

  const pageSize = options?.pageSize ?? TASK_PAGE_SIZE;
  const from = (filters.page - 1) * pageSize;
  const to = from + pageSize - 1;
  const today = todayIsoDate();

  let query = supabase
    .from("tasks")
    .select(TASK_SELECT, { count: "exact" })
    .eq("workspace_id", workspaceId);

  const projectFilter = options?.forcedProjectId ?? filters.projectId;
  if (projectFilter !== "all" && uuidSchema.safeParse(projectFilter).success) {
    query = query.eq("project_id", projectFilter);
  }

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.priority !== "all") {
    query = query.eq("priority", filters.priority);
  }
  if (filters.assignee === "unassigned") {
    query = query.is("assignee_id", null);
  } else if (filters.assignee !== "all" && uuidSchema.safeParse(filters.assignee).success) {
    query = query.eq("assignee_id", filters.assignee);
  }

  switch (filters.due) {
    case "overdue":
      query = query.lt("due_date", today).neq("status", "done");
      break;
    case "today":
      query = query.eq("due_date", today);
      break;
    case "upcoming":
      query = query.gt("due_date", today).neq("status", "done");
      break;
    case "none":
      query = query.is("due_date", null);
      break;
    default:
      break;
  }

  // Text column order in Postgres is alphabetical, not urgency-ranked.
  // For priority_desc, sort by TASK_PRIORITY_RANK before paginating accurately.
  // Always include immutable `id` as final tie-breaker so Postgres MVCC row updates
  // never reshuffle rows created in the same transaction (e.g., from templates).
  if (filters.sort === "priority_desc") {
    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(500);
    if (error || !data) return { items: [], total: 0 };

    const mapped = data.map((row) => mapTaskRow(row as Parameters<typeof mapTaskRow>[0]));
    const sorted = sortTasksByPriorityDesc(mapped);
    return {
      items: sorted.slice(from, to + 1),
      total: count ?? sorted.length,
    };
  }

  switch (filters.sort) {
    case "due_asc":
      query = query
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });
      break;
    case "title_asc":
      query = query.order("title", { ascending: true }).order("id", { ascending: true });
      break;
    default:
      query = query.order("created_at", { ascending: false }).order("id", { ascending: true });
      break;
  }

  const { data, count, error } = await query.range(from, to);
  if (error || !data) return { items: [], total: 0 };

  return {
    items: data.map((row) => mapTaskRow(row as Parameters<typeof mapTaskRow>[0])),
    total: count ?? data.length,
  };
}

export async function listTasksForBoard(
  workspaceId: string,
  options?: { projectId?: string; filters?: ParsedTaskFilters },
): Promise<TaskItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];

  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("tasks")
    .select(TASK_SELECT)
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(200);

  const projectFilter = options?.projectId ?? options?.filters?.projectId ?? "all";
  if (projectFilter !== "all" && uuidSchema.safeParse(projectFilter).success) {
    query = query.eq("project_id", projectFilter);
  }
  if (options?.filters?.priority && options.filters.priority !== "all") {
    query = query.eq("priority", options.filters.priority);
  }
  if (options?.filters?.assignee === "unassigned") {
    query = query.is("assignee_id", null);
  } else if (
    options?.filters?.assignee &&
    options.filters.assignee !== "all" &&
    uuidSchema.safeParse(options.filters.assignee).success
  ) {
    query = query.eq("assignee_id", options.filters.assignee);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((row) => mapTaskRow(row as Parameters<typeof mapTaskRow>[0]));
}

export async function getTaskCounts(workspaceId: string, projectId?: string): Promise<TaskCounts> {
  if (!uuidSchema.safeParse(workspaceId).success) return EMPTY_COUNTS;

  const supabase = await createServerSupabaseClient();
  if (!supabase) return EMPTY_COUNTS;

  const today = todayIsoDate();
  const baseFilter = () => {
    let q = supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId);
    if (projectId && uuidSchema.safeParse(projectId).success) {
      q = q.eq("project_id", projectId);
    }
    return q;
  };

  const [todoRes, inProgressRes, doneRes, overdueRes] = await Promise.all([
    baseFilter().eq("status", "todo"),
    baseFilter().eq("status", "in_progress"),
    baseFilter().eq("status", "done"),
    baseFilter().lt("due_date", today).neq("status", "done"),
  ]);

  const todo = todoRes.count ?? 0;
  const inProgress = inProgressRes.count ?? 0;
  const done = doneRes.count ?? 0;
  const overdue = overdueRes.count ?? 0;

  return {
    total: todo + inProgress + done,
    todo,
    inProgress,
    done,
    overdue,
  };
}
