import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LayoutTemplate,
  Settings,
  Users,
} from "lucide-react";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { getTaskCounts } from "@/features/tasks/queries";
import { RoleBadge } from "@/components/shared/role-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Dashboard",
};

interface WorkspaceDashboardProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ notice?: string }>;
}

export default async function WorkspaceDashboardPage({
  params,
  searchParams,
}: WorkspaceDashboardProps) {
  const { workspaceId } = await params;
  const query = await searchParams;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const [members, activeProjects, taskCounts] = await Promise.all([
    listWorkspaceMembers(workspaceId, ctx.userId),
    listWorkspaceProjects(workspaceId, "active"),
    getTaskCounts(workspaceId),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {query.notice === "password_updated" ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your password has been updated.</span>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {ctx.workspace.name}
            </h1>
            <p className="font-mono text-xs text-[var(--muted-foreground)]">
              /{ctx.workspace.slug}
            </p>
          </div>
        </div>
        <RoleBadge role={ctx.workspace.role} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">Active Projects</p>
            <CardTitle className="text-2xl">{activeProjects.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">To Do</p>
            <CardTitle className="text-2xl">{taskCounts.todo}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">In Progress</p>
            <CardTitle className="text-2xl">{taskCounts.inProgress}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">Done</p>
            <CardTitle className="text-2xl">{taskCounts.done}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <p className="text-xs text-[var(--muted-foreground)]">Overdue</p>
            <CardTitle
              className={`text-2xl ${taskCounts.overdue > 0 ? "text-[var(--destructive)]" : ""}`}
            >
              {taskCounts.overdue}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderKanban className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Projects
            </CardTitle>
            <CardDescription>
              {activeProjects.length} active {activeProjects.length === 1 ? "project" : "projects"}{" "}
              visible to all workspace members.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/projects`}>
                Open projects
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckSquare className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Tasks &amp; Kanban
            </CardTitle>
            <CardDescription>
              {taskCounts.total} total {taskCounts.total === 1 ? "task" : "tasks"} across this
              workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/tasks`}>
                Open tasks
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Team &amp; Invites
            </CardTitle>
            <CardDescription>
              {members.length} {members.length === 1 ? "member" : "members"} in this workspace.
              Teammate emails stay private.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/team`}>
                Manage team
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Workspace Settings
            </CardTitle>
            <CardDescription>
              Rename workspace, update slug, or manage owner controls.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/settings`}>
                Open settings
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Activity Feed
            </CardTitle>
            <CardDescription>
              Review recent task and comment updates generated automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/activity`}>
                View activity
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Notifications
            </CardTitle>
            <CardDescription>
              In-app updates visible only to you. Mark items read anytime.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/notifications`}>
                Open notifications
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Calendar &amp; Milestones
            </CardTitle>
            <CardDescription>
              View scheduled task due dates, milestones, and timelines.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/calendar`}>
                Open calendar
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Reports &amp; Export
            </CardTitle>
            <CardDescription>
              Project progress, team workload, time logged, and safe CSV export.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/reports`}>
                Open reports
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <LayoutTemplate className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Project Templates
            </CardTitle>
            <CardDescription>
              Reuse task lists, tasks, subtasks, milestones, and schedules across new projects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/templates`}>
                Manage templates
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
