import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  FolderKanban,
  LayoutDashboard,
  LayoutTemplate,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { listWorkspaceActivity } from "@/features/collaboration/queries";
import { describeActivity } from "@/features/collaboration/utils";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { getWorkspaceReportData } from "@/features/reporting/queries";
import { getTaskCounts } from "@/features/tasks/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RoleBadge } from "@/components/shared/role-badge";
import { StatCard } from "@/components/shared/stat-card";
import { UserAvatar } from "@/components/shared/task-indicators";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { canCreateProject } from "@/lib/auth/permissions";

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

  const [members, activeProjects, report, activity] = await Promise.all([
    listWorkspaceMembers(workspaceId, ctx.userId),
    listWorkspaceProjects(workspaceId, "active"),
    getWorkspaceReportData(workspaceId, false, false),
    listWorkspaceActivity(workspaceId),
  ]);

  const taskCounts = report.tasksTruncated
    ? await getTaskCounts(workspaceId)
    : report.projects.reduce(
        (acc, p) => ({
          todo: acc.todo + p.todo,
          inProgress: acc.inProgress + p.inProgress,
          done: acc.done + p.done,
          overdue: acc.overdue + p.overdue,
          total: acc.total + p.todo + p.inProgress + p.done,
        }),
        { todo: 0, inProgress: 0, done: 0, overdue: 0, total: 0 },
      );

  const progressByProject = new Map(report.projects.map((p) => [p.projectId, p]));
  const totalTasks = taskCounts.total;
  const completionPct = totalTasks > 0 ? Math.round((taskCounts.done / totalTasks) * 100) : 0;
  const donePct = totalTasks > 0 ? (taskCounts.done / totalTasks) * 100 : 0;
  const inProgressPct = totalTasks > 0 ? (taskCounts.inProgress / totalTasks) * 100 : 0;
  const recentActivity = activity.slice(0, 6);
  const allowCreateProject = canCreateProject(ctx.workspace.role);

  const quickLinks = [
    { label: "Calendar", href: `/workspaces/${workspaceId}/calendar`, icon: CalendarDays },
    { label: "Templates", href: `/workspaces/${workspaceId}/templates`, icon: LayoutTemplate },
    { label: "Reports", href: `/workspaces/${workspaceId}/reports`, icon: BarChart3 },
    { label: "Team", href: `/workspaces/${workspaceId}/team`, icon: Users },
    { label: "Notifications", href: `/workspaces/${workspaceId}/notifications`, icon: Bell },
    { label: "Settings", href: `/workspaces/${workspaceId}/settings`, icon: Settings },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {query.notice === "password_updated" ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your password has been updated.</span>
        </Alert>
      ) : null}

      <PageHeader
        icon={<LayoutDashboard className="h-5 w-5" aria-hidden="true" />}
        title={ctx.workspace.name}
        description={`/${ctx.workspace.slug} · ${members.length} ${members.length === 1 ? "member" : "members"}`}
        badge={<RoleBadge role={ctx.workspace.role} />}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/tasks`}>
                <CheckSquare className="h-4 w-4" aria-hidden="true" />
                View tasks
              </Link>
            </Button>
            {allowCreateProject ? (
              <Button asChild size="sm">
                <Link href={`/workspaces/${workspaceId}/projects`}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New project
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {/* Primary KPI strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Active Projects"
          value={activeProjects.length}
          tone="primary"
          icon={<FolderKanban className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="To Do"
          value={taskCounts.todo}
          tone="default"
          icon={<Circle className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="In Progress"
          value={taskCounts.inProgress}
          tone="info"
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Done"
          value={taskCounts.done}
          tone="success"
          hint={totalTasks > 0 ? `${completionPct}%` : undefined}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Overdue"
          value={taskCounts.overdue}
          tone="destructive"
          icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      {/* Overall workspace progress bar */}
      {totalTasks > 0 ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow-xs)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--foreground)]">
                Workspace task completion
              </span>
              <Badge variant="success" className="font-mono tabular-nums">
                {completionPct}%
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--muted-foreground)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Done ({taskCounts.done})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
                In Progress ({taskCounts.inProgress})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full bg-[var(--border-strong)]"
                  aria-hidden="true"
                />
                To Do ({taskCounts.todo})
              </span>
            </div>
          </div>
          <div
            className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
            role="progressbar"
            aria-valuenow={completionPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workspace task completion percentage"
          >
            <div
              className="h-full bg-emerald-500 transition-[width] duration-300"
              style={{ width: `${donePct}%` }}
            />
            <div
              className="h-full bg-sky-500 transition-[width] duration-300"
              style={{ width: `${inProgressPct}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Main two-column workspace overview */}
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        {/* Active Projects list */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle>Active Projects</CardTitle>
              <CardDescription>
                Visible to all {members.length} workspace{" "}
                {members.length === 1 ? "member" : "members"}.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/workspaces/${workspaceId}/projects`}>
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {activeProjects.length === 0 ? (
              <EmptyState
                compact
                icon={<FolderKanban className="h-4 w-4" aria-hidden="true" />}
                title="No active projects yet"
                description={
                  allowCreateProject
                    ? "Create a project from scratch or launch one from a reusable template."
                    : "Projects created by editors will appear here."
                }
                action={
                  allowCreateProject ? (
                    <Button asChild size="sm">
                      <Link href={`/workspaces/${workspaceId}/projects`}>Create project</Link>
                    </Button>
                  ) : null
                }
              />
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {activeProjects.slice(0, 6).map((project) => {
                  const prog = progressByProject.get(project.id);
                  const projTotal = prog ? prog.todo + prog.inProgress + prog.done : 0;
                  const projPct =
                    projTotal > 0 && prog ? Math.round((prog.done / projTotal) * 100) : 0;
                  return (
                    <li key={project.id}>
                      <Link
                        href={`/workspaces/${workspaceId}/projects/${project.id}`}
                        className="group -mx-2 flex flex-col gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-[var(--surface-subtle)] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--primary)]">
                              {project.name}
                            </span>
                            {prog && prog.overdue > 0 ? (
                              <Badge variant="destructive" className="font-mono tabular-nums">
                                {prog.overdue} overdue
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[var(--muted-foreground)]">
                            {project.description ?? `Created by ${project.creatorName}`}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3 sm:w-40">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                            <div
                              className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300"
                              style={{ width: `${projPct}%` }}
                            />
                          </div>
                          <span className="w-14 text-right font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                            {prog ? `${prog.done}/${projTotal}` : "0/0"}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Right rail: Recent Activity + Quick Navigation */}
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Recent Activity
                </CardTitle>
                <CardDescription>Latest automated workspace events.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/workspaces/${workspaceId}/activity`}>All</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentActivity.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-6 text-center text-xs text-[var(--muted-foreground)]">
                  Activity will appear as tasks and comments are created.
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {recentActivity.map((item) => (
                    <li key={item.id} className="flex items-start gap-2.5">
                      <UserAvatar name={item.actorName} size="xs" className="mt-0.5 h-6 w-6" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-snug text-[var(--foreground-secondary)]">
                          <span className="font-semibold text-[var(--foreground)]">
                            {item.actorName}
                          </span>{" "}
                          {describeActivity(item)}
                        </p>
                        <p className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[var(--muted-foreground)]">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Shortcuts</CardTitle>
              <CardDescription>Jump straight to workspace modules.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {quickLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--foreground-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      <Icon className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
