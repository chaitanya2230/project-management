import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface MilestoneItem {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  description: string | null;
  dueDate: string;
  status: "open" | "completed";
}

export interface CalendarEventItem {
  id: string;
  kind: "task" | "milestone";
  title: string;
  date: string;
  projectId: string;
  projectName: string;
  status: string;
}

export async function listWorkspaceMilestones(
  workspaceId: string,
  projectId?: string,
): Promise<MilestoneItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("milestones")
    .select("id, project_id, title, description, due_date, status, projects(name)")
    .eq("workspace_id", workspaceId)
    .order("due_date", { ascending: true })
    .limit(100);

  if (projectId && uuidSchema.safeParse(projectId).success) {
    query = query.eq("project_id", projectId);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((row) => {
    const project = row.projects as unknown as { name: string } | null;
    return {
      id: row.id,
      projectId: row.project_id,
      projectName: project?.name ?? "Project",
      title: row.title,
      description: row.description,
      dueDate: row.due_date,
      status: row.status,
    };
  });
}

export async function listCalendarItems(
  workspaceId: string,
  projectId?: string,
): Promise<CalendarEventItem[]> {
  if (!uuidSchema.safeParse(workspaceId).success) return [];
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let taskQuery = supabase
    .from("tasks")
    .select("id, project_id, title, due_date, status, projects(name)")
    .eq("workspace_id", workspaceId)
    .not("due_date", "is", null)
    .order("due_date", { ascending: true })
    .limit(200);

  if (projectId && uuidSchema.safeParse(projectId).success) {
    taskQuery = taskQuery.eq("project_id", projectId);
  }

  const [taskRes, milestones] = await Promise.all([
    taskQuery,
    listWorkspaceMilestones(workspaceId, projectId),
  ]);

  const items: CalendarEventItem[] = [];
  for (const row of taskRes.data ?? []) {
    if (!row.due_date) continue;
    const project = row.projects as unknown as { name: string } | null;
    items.push({
      id: row.id,
      kind: "task",
      title: row.title,
      date: row.due_date,
      projectId: row.project_id,
      projectName: project?.name ?? "Project",
      status: row.status,
    });
  }

  for (const m of milestones) {
    items.push({
      id: m.id,
      kind: "milestone",
      title: m.title,
      date: m.dueDate,
      projectId: m.projectId,
      projectName: m.projectName,
      status: m.status,
    });
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}
