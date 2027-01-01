import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, LayoutTemplate } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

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

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/workspaces/${workspaceId}/projects`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to projects
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {project.name}
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              {project.description ?? "No description provided."}
            </p>
            <p className="text-xs text-[var(--muted-foreground)]">
              Created by {project.creatorName}
              {project.status === "archived" ? " · Archived (tasks are read-only)" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canCreateTask(ctx.workspace.role) ? (
            <Button asChild variant="outline" size="sm">
              <Link
                href={`/workspaces/${workspaceId}/templates?create=1&mode=from_project&projectId=${project.id}`}
              >
                <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                Save as template
              </Link>
            </Button>
          ) : null}
          <Badge variant={project.status === "active" ? "secondary" : "outline"}>
            {project.status === "active" ? "Active" : "Archived"}
          </Badge>
        </div>
      </div>

      <ProjectSubNav
        workspaceId={workspaceId}
        projectId={project.id}
        active={filters.view === "board" ? "board" : "overview"}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">To Do</p>
            <CardTitle className="text-2xl">{counts.todo}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">In Progress</p>
            <CardTitle className="text-2xl">{counts.inProgress}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">Done</p>
            <CardTitle className="text-2xl">{counts.done}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">Overdue</p>
            <CardTitle className={`text-2xl ${counts.overdue > 0 ? "text-[var(--destructive)]" : ""}`}>
              {counts.overdue}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {showCreateTask ? (
        <CreateTaskForm
          workspaceId={workspaceId}
          projects={[{ id: project.id, name: project.name }]}
          members={memberOptions}
          defaultProjectId={project.id}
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
