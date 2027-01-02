import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  LayoutTemplate,
} from "lucide-react";
import { ProjectDetailControls } from "@/features/projects/components/project-detail-controls";
import { ProjectSubNav } from "@/features/projects/components/project-sub-nav";
import { getWorkspaceProject } from "@/features/projects/queries";
import { CreateTaskForm } from "@/features/tasks/components/create-task-form";
import { TaskFilters } from "@/features/tasks/components/task-filters";
import { TaskKanbanBoard } from "@/features/tasks/components/task-kanban-board";
import { TaskListTable } from "@/features/tasks/components/task-list-table";
import { getTaskCounts, listTasksForBoard, listWorkspaceTasks } from "@/features/tasks/queries";
import { parseTaskFilters } from "@/features/tasks/schemas";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { canCreateTask, canDeleteProject, canEditProject } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Project Overview",
};

interface ProjectDetailPageProps {
  params: Promise<{ workspaceId: string; projectId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

export default async function ProjectDetailPage({ params, searchParams }: ProjectDetailPageProps) {
  const { workspaceId, projectId } = await params;
  const rawQuery = await searchParams;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const project = await getWorkspaceProject(workspaceId, projectId);
  if (!project) notFound();

  const filters = parseTaskFilters(rawQuery);
  const [counts, members] = await Promise.all([
    getTaskCounts(workspaceId, projectId),
    listWorkspaceMembers(workspaceId, ctx.userId),
  ]);

  const memberOptions = members.map((m) => ({ userId: m.userId, displayName: m.displayName }));
  const listResult =
    filters.view === "list"
      ? await listWorkspaceTasks(workspaceId, filters, { forcedProjectId: projectId })
      : { items: [], total: 0 };
  const boardTasks =
    filters.view === "board" ? await listTasksForBoard(workspaceId, { projectId, filters }) : [];

  const canEdit = canEditProject({
    actorRole: ctx.workspace.role,
    actorUserId: ctx.userId,
    projectCreatedBy: project.createdBy,
  });
  const canDelete = canDeleteProject(ctx.workspace.role);
  const showCreateTask = canCreateTask(ctx.workspace.role) && project.status === "active";
  const completionPct = counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        backLink={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/workspaces/${workspaceId}/projects`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to projects
            </Link>
          </Button>
        }
        icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
        title={project.name}
        description={`${project.description ?? "No description provided."} · Created by ${project.creatorName}${
          project.status === "archived" ? " · Archived (read-only)" : ""
        }`}
        badge={
          <Badge variant={project.status === "active" ? "success" : "outline"}>
            {project.status === "active" ? "Active" : "Archived"}
          </Badge>
        }
        actions={
          canCreateTask(ctx.workspace.role) ? (
            <Button asChild variant="outline" size="sm">
              <Link
                href={`/workspaces/${workspaceId}/templates?create=1&mode=from_project&projectId=${project.id}`}
              >
                <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                Save as template
              </Link>
            </Button>
          ) : null
        }
      />

      <ProjectSubNav
        workspaceId={workspaceId}
        projectId={project.id}
        active={filters.view === "board" ? "board" : "overview"}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="To Do"
          value={counts.todo}
          tone="default"
          icon={<Circle className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="In Progress"
          value={counts.inProgress}
          tone="info"
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Done"
          value={counts.done}
          tone="success"
          hint={counts.total > 0 ? `${completionPct}%` : undefined}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Overdue"
          value={counts.overdue}
          tone="destructive"
          icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      {showCreateTask ? (
        <CreateTaskForm
          workspaceId={workspaceId}
          userRole={ctx.workspace.role}
          projects={[{ id: project.id, name: project.name }]}
          members={memberOptions}
          defaultProjectId={project.id}
          defaultOpen={rawQuery.newTask === "1"}
        />
      ) : null}

      <TaskFilters filters={filters} members={memberOptions} hideProjectFilter />

      {filters.view === "list" ? (
        <TaskListTable
          workspaceId={workspaceId}
          currentUserId={ctx.userId}
          userRole={ctx.workspace.role}
          items={listResult.items}
          total={listResult.total}
          page={filters.page}
          members={memberOptions}
          showProjectColumn={false}
        />
      ) : (
        <TaskKanbanBoard
          workspaceId={workspaceId}
          currentUserId={ctx.userId}
          userRole={ctx.workspace.role}
          initialTasks={boardTasks}
          members={memberOptions}
        />
      )}

      <ProjectDetailControls
        workspaceId={workspaceId}
        projectId={project.id}
        name={project.name}
        description={project.description}
        status={project.status}
        canEdit={canEdit}
        canDelete={canDelete}
      />
    </div>
  );
}
