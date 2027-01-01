import type {
  CalendarEventEntry,
  CalendarMilestoneEntry,
  CalendarTaskEntry,
  UnifiedCalendarItem,
} from "@/features/planning/calendar-utils";
import type { TaskItem } from "@/features/tasks/queries";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProjectStatus } from "@/types/domain";

/**
 * Fetches tasks (with due_date), milestones, and independent calendar events.
 * Accepts optional projectId so a future global calendar can aggregate across projects.
 */
export async function listProjectCalendarBundle(
  workspaceId: string,
  projectId?: string,
): Promise<{
  items: UnifiedCalendarItem[];
  tasks: CalendarTaskEntry[];
  milestones: CalendarMilestoneEntry[];
  events: CalendarEventEntry[];
}> {
  const empty = { items: [], tasks: [], milestones: [], events: [] };
  if (!uuidSchema.safeParse(workspaceId).success) return empty;
  if (projectId && !uuidSchema.safeParse(projectId).success) return empty;

  const supabase = await createServerSupabaseClient();
  if (!supabase) return empty;

  let taskQuery = supabase
    .from("tasks")
    .select(
      "id, workspace_id, project_id, title, description, status, priority, position, assignee_id, start_date, due_date, created_by, created_at, updated_at, projects(name, status), assignee:profiles!tasks_assignee_id_fkey(display_name)",
    )
    .eq("workspace_id", workspaceId)
    .not("due_date", "is", null)
    .order("due_date", { ascending: true })
    .limit(500);

  let msQuery = supabase
    .from("milestones")
    .select(
      "id, workspace_id, project_id, title, description, due_date, status, projects(name, status)",
    )
    .eq("workspace_id", workspaceId)
    .order("due_date", { ascending: true })
    .limit(200);

  let eventQuery = supabase
    .from("calendar_events")
    .select(
      "id, workspace_id, project_id, title, description, is_all_day, start_date, end_date, start_at, end_at, event_timezone, location, created_by, profiles(display_name), projects(name, status)",
    )
    .eq("workspace_id", workspaceId)
    .order("start_date", { ascending: true })
    .limit(500);

  let participantQuery = supabase
    .from("calendar_event_participants")
    .select("event_id, user_id, profiles(display_name)")
    .eq("workspace_id", workspaceId)
    .limit(1000);

  if (projectId) {
    taskQuery = taskQuery.eq("project_id", projectId);
    msQuery = msQuery.eq("project_id", projectId);
    eventQuery = eventQuery.eq("project_id", projectId);
  }

  const [taskRes, msRes, eventRes] = await Promise.all([taskQuery, msQuery, eventQuery]);

  const eventIds = (eventRes.data ?? []).map((e) => e.id);
  const participantsByEvent = new Map<string, { userId: string; displayName: string }[]>();
  if (eventIds.length > 0) {
    participantQuery = participantQuery.in("event_id", eventIds);
    const { data: partData } = await participantQuery;
    for (const p of partData ?? []) {
      const profile = p.profiles as unknown as { display_name: string } | null;
      const list = participantsByEvent.get(p.event_id) ?? [];
      list.push({ userId: p.user_id, displayName: profile?.display_name ?? "TeamBoard Member" });
      participantsByEvent.set(p.event_id, list);
    }
  }

  const tasks: CalendarTaskEntry[] = [];
  for (const row of taskRes.data ?? []) {
    if (!row.due_date) continue;
    const project = row.projects as unknown as { name: string; status: ProjectStatus } | null;
    const assignee = row.assignee as unknown as { display_name: string } | null;
    const task: TaskItem = {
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
      dueDate: row.due_date,
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
    tasks.push({
      id: row.id,
      kind: "task",
      task,
      startDate: row.start_date ?? null,
      dueDate: row.due_date,
    });
  }

  const milestones: CalendarMilestoneEntry[] = (msRes.data ?? []).map((row) => {
    const project = row.projects as unknown as { name: string; status: ProjectStatus } | null;
    return {
      id: row.id,
      kind: "milestone",
      workspaceId: row.workspace_id,
      projectId: row.project_id,
      projectName: project?.name ?? "Project",
      projectStatus: project?.status ?? "active",
      title: row.title,
      description: row.description,
      dueDate: row.due_date,
      status: row.status,
    };
  });

  const events: CalendarEventEntry[] = (eventRes.data ?? []).map((row) => {
    const project = row.projects as unknown as { name: string; status: ProjectStatus } | null;
    const creator = row.profiles as unknown as { display_name: string } | null;
    const participants = participantsByEvent.get(row.id) ?? [];
    return {
      id: row.id,
      kind: "event",
      workspaceId: row.workspace_id,
      projectId: row.project_id,
      projectName: project?.name ?? "Project",
      projectStatus: project?.status ?? "active",
      title: row.title,
      description: row.description,
      isAllDay: row.is_all_day,
      startDate: row.start_date,
      endDate: row.end_date,
      startAt: row.start_at,
      endAt: row.end_at,
      eventTimezone: row.event_timezone || "UTC",
      location: row.location,
      createdBy: row.created_by,
      creatorName: creator?.display_name ?? "Former member",
      participantIds: participants.map((p) => p.userId),
      participants,
    };
  });

  return {
    items: [...events, ...milestones, ...tasks],
    tasks,
    milestones,
    events,
  };
}
