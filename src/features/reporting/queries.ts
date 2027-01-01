import { cache } from "react";
import { uuidSchema } from "@/features/workspaces/schemas";
import { todayIsoDate } from "@/features/tasks/utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface TeamWorkloadRow {
  assigneeName: string;
  openCount: number;
  doneCount: number;
  overdueCount: number;
}

export interface ProjectProgressRow {
  projectId: string;
  projectName: string;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
}

export interface ExportableTaskRow {
  title: string;
  projectName: string;
  status: string;
  priority: string;
  assigneeName: string;
  dueDate: string;
}

export interface WorkspaceReportData {
  projects: ProjectProgressRow[];
  workload: TeamWorkloadRow[];
  totalMinutesLogged: number;
  exportRows: ExportableTaskRow[];
  tasksTruncated: boolean;
}

const REPORT_TASKS_LIMIT = 500;

export const getWorkspaceReportData = cache(
  async (
    workspaceId: string,
    includeTimeEntries = true,
    includeExportRows = true,
  ): Promise<WorkspaceReportData> => {
    const empty: WorkspaceReportData = {
      projects: [],
      workload: [],
      totalMinutesLogged: 0,
      exportRows: [],
      tasksTruncated: false,
    };
    if (!uuidSchema.safeParse(workspaceId).success) return empty;

    const supabase = await createServerSupabaseClient();
    if (!supabase) return empty;

    const today = todayIsoDate();

    const taskSelect = includeExportRows
      ? "id, project_id, title, status, priority, due_date, projects(name), assignee:profiles!tasks_assignee_id_fkey(display_name)"
      : "project_id, status, due_date, projects(name)";

    const tasksQuery = supabase
      .from("tasks")
      .select(taskSelect)
      .eq("workspace_id", workspaceId)
      .limit(REPORT_TASKS_LIMIT);

    const [tasksRes, timeRes] = includeTimeEntries
      ? await Promise.all([
          tasksQuery,
          supabase
            .from("time_entries")
            .select("duration_minutes")
            .eq("workspace_id", workspaceId)
            .limit(1000),
        ])
      : [await tasksQuery, { data: null }];

    const taskRows = (tasksRes.data ?? []) as unknown as Array<{
      project_id: string;
      title?: string;
      status: string;
      priority?: string;
      due_date: string | null;
      projects: { name: string } | null;
      assignee?: { display_name: string } | null;
    }>;

    const projectMap = new Map<string, ProjectProgressRow>();
    const workloadMap = new Map<string, TeamWorkloadRow>();
    const exportRows: ExportableTaskRow[] = [];

    for (const row of taskRows) {
      const projectName = row.projects?.name ?? "Project";
      const isOverdue = Boolean(row.due_date && row.due_date < today && row.status !== "done");

      const pEntry = projectMap.get(row.project_id) ?? {
        projectId: row.project_id,
        projectName,
        todo: 0,
        inProgress: 0,
        done: 0,
        overdue: 0,
      };
      if (row.status === "todo") pEntry.todo += 1;
      if (row.status === "in_progress") pEntry.inProgress += 1;
      if (row.status === "done") pEntry.done += 1;
      if (isOverdue) pEntry.overdue += 1;
      projectMap.set(row.project_id, pEntry);

      if (includeExportRows) {
        const assigneeName = row.assignee?.display_name ?? "Unassigned";
        const wEntry = workloadMap.get(assigneeName) ?? {
          assigneeName,
          openCount: 0,
          doneCount: 0,
          overdueCount: 0,
        };
        if (row.status === "done") wEntry.doneCount += 1;
        else wEntry.openCount += 1;
        if (isOverdue) wEntry.overdueCount += 1;
        workloadMap.set(assigneeName, wEntry);

        exportRows.push({
          title: row.title ?? "",
          projectName,
          status: row.status,
          priority: row.priority ?? "",
          assigneeName,
          dueDate: row.due_date ?? "",
        });
      }
    }

    const totalMinutesLogged = (timeRes.data ?? []).reduce(
      (sum, row) => sum + (row.duration_minutes ?? 0),
      0,
    );

    return {
      projects: Array.from(projectMap.values()).sort((a, b) =>
        a.projectName.localeCompare(b.projectName),
      ),
      workload: Array.from(workloadMap.values()).sort((a, b) => b.openCount - a.openCount),
      totalMinutesLogged,
      exportRows,
      tasksTruncated: taskRows.length >= REPORT_TASKS_LIMIT,
    };
  },
);
