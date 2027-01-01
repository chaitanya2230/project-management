import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, FolderKanban, LayoutTemplate } from "lucide-react";
import { CreateProjectForm } from "@/features/projects/components/create-project-form";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { projectStatusFilterSchema } from "@/features/projects/schemas";
import { getWorkspaceReportData } from "@/features/reporting/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { canCreateProject } from "@/lib/auth/permissions";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar, getInitialsFromName } from "@/components/shared/task-indicators";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Projects",
};

interface WorkspaceProjectsPageProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ status?: string }>;
}

export default async function WorkspaceProjectsPage({
  params,
  searchParams,
}: WorkspaceProjectsPageProps) {
  const { workspaceId } = await params;
  const query = await searchParams;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const parsedStatus = projectStatusFilterSchema.safeParse(query.status);
  const statusFilter = parsedStatus.success ? parsedStatus.data : "active";
  const [projects, report] = await Promise.all([
    listWorkspaceProjects(workspaceId, statusFilter),
    getWorkspaceReportData(workspaceId, false, false),
  ]);
  const progressByProject = new Map(report.projects.map((p) => [p.projectId, p]));
  const showCreate = canCreateProject(ctx.workspace.role);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
        title="Projects"
        description={`All workspace members can view every project in ${ctx.workspace.name}.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/workspaces/${workspaceId}/templates`}>
              <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
              Templates
            </Link>
          </Button>
        }
      />

      {showCreate ? <CreateProjectForm workspaceId={workspaceId} /> : null}

      {/* Segmented status filter */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div
          role="tablist"
          aria-label="Project status filter"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1"
        >
          <Link
            href={`/workspaces/${workspaceId}/projects?status=active`}
            role="tab"
            aria-selected={statusFilter === "active"}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === "active"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-xs)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Active
          </Link>
          <Link
            href={`/workspaces/${workspaceId}/projects?status=archived`}
            role="tab"
            aria-selected={statusFilter === "archived"}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === "archived"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-xs)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Archived
          </Link>
        </div>
        <span className="font-mono text-xs tabular-nums text-[var(--muted-foreground)]">
          {projects.length} {projects.length === 1 ? "project" : "projects"}
        </span>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title={statusFilter === "active" ? "No active projects yet" : "No archived projects"}
          description={
            statusFilter === "active"
              ? showCreate
                ? "Create your first project to start organizing tasks, calendars, and discussions."
                : "Projects created by members, admins, or owners will appear here."
              : "Archived projects will appear here for future reference."
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const prog = progressByProject.get(project.id);
            const total = prog ? prog.todo + prog.inProgress + prog.done : 0;
            const pct = total > 0 && prog ? Math.round((prog.done / total) * 100) : 0;

            return (
              <Card
                key={project.id}
                className="group flex flex-col justify-between transition-[border-color,box-shadow] duration-150 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)]"
              >
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[11px] font-bold text-[var(--primary)]"
                      >
                        {getInitialsFromName(project.name)}
                      </span>
                      <CardTitle className="truncate text-[15px]">{project.name}</CardTitle>
                    </div>
                    <Badge variant={project.status === "active" ? "success" : "outline"}>
                      {project.status === "active" ? "Active" : "Archived"}
                    </Badge>
                  </div>
                  <CardDescription className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs">
                    {project.description ?? "No description provided."}
                  </CardDescription>

                  {/* Real task progress bar */}
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                      <span>Progress</span>
                      <span className="font-mono tabular-nums">
                        {prog ? `${prog.done}/${total}` : "0/0"} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-subtle)]/50 px-5 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <UserAvatar name={project.creatorName} size="xs" />
                    <span className="truncate text-xs text-[var(--muted-foreground)]">
                      {project.creatorName}
                    </span>
                  </div>
                  <Button asChild variant="outline" size="sm" className="h-7 px-2.5 text-xs">
                    <Link href={`/workspaces/${workspaceId}/projects/${project.id}`}>
                      Open
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
