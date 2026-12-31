import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckSquare } from "lucide-react";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { CreateTaskForm } from "@/features/tasks/components/create-task-form";
import { TaskFilters } from "@/features/tasks/components/task-filters";
import { TaskKanbanBoard } from "@/features/tasks/components/task-kanban-board";
import { TaskListTable } from "@/features/tasks/components/task-list-table";
import { listTasksForBoard, listWorkspaceTasks } from "@/features/tasks/queries";
import { parseTaskFilters } from "@/features/tasks/schemas";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { canCreateTask } from "@/lib/auth/permissions";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Tasks",
};

interface WorkspaceTasksPageProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

export default async function WorkspaceTasksPage({
  params,
  searchParams,
}: WorkspaceTasksPageProps) {
  const { workspaceId } = await params;
  const rawQuery = await searchParams;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const filters = parseTaskFilters(rawQuery);
  const [projects, members] = await Promise.all([
    listWorkspaceProjects(workspaceId, "active"),
    listWorkspaceMembers(workspaceId, ctx.userId),
  ]);

  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));
  const memberOptions = members.map((m) => ({ userId: m.userId, displayName: m.displayName }));
  const showCreate = canCreateTask(ctx.workspace.role) && projectOptions.length > 0;

  const listResult =
    filters.view === "list"
      ? await listWorkspaceTasks(workspaceId, filters)
      : { items: [], total: 0 };
  const boardTasks =
    filters.view === "board" ? await listTasksForBoard(workspaceId, { filters }) : [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <CheckSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Tasks
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              Track work across {ctx.workspace.name} in List or Kanban Board view.
            </p>
          </div>
        </div>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create a project first</CardTitle>
            <CardDescription>
              Tasks belong to projects. Create an active project to start adding tasks.
            </CardDescription>
            <div className="pt-2">
              <Button asChild size="sm">
                <Link href={`/workspaces/${workspaceId}/projects`}>Go to projects</Link>
              </Button>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <>
          {showCreate ? (
            <CreateTaskForm
              workspaceId={workspaceId}
              projects={projectOptions}
              members={memberOptions}
            />
          ) : null}

          <TaskFilters filters={filters} projects={projectOptions} members={memberOptions} />

          {filters.view === "list" ? (
            <TaskListTable
              workspaceId={workspaceId}
              currentUserId={ctx.userId}
              userRole={ctx.workspace.role}
              items={listResult.items}
              total={listResult.total}
              page={filters.page}
              members={memberOptions}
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
        </>
      )}
    </div>
  );
}
