import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, FolderKanban, LayoutTemplate } from "lucide-react";
import { CreateProjectForm } from "@/features/projects/components/create-project-form";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { projectStatusFilterSchema } from "@/features/projects/schemas";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { canCreateProject } from "@/lib/auth/permissions";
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
  const projects = await listWorkspaceProjects(workspaceId, statusFilter);
  const showCreate = canCreateProject(ctx.workspace.role);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Projects
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              All workspace members can view every project in {ctx.workspace.name}.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/workspaces/${workspaceId}/templates`}>
            <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
            Project Templates
          </Link>
        </Button>
      </div>

      {showCreate ? <CreateProjectForm workspaceId={workspaceId} /> : null}

      <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
        <Button asChild variant={statusFilter === "active" ? "secondary" : "ghost"} size="sm">
          <Link href={`/workspaces/${workspaceId}/projects?status=active`}>Active</Link>
        </Button>
        <Button asChild variant={statusFilter === "archived" ? "secondary" : "ghost"} size="sm">
          <Link href={`/workspaces/${workspaceId}/projects?status=archived`}>Archived</Link>
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {statusFilter === "active" ? "No active projects yet" : "No archived projects"}
            </CardTitle>
            <CardDescription>
              {statusFilter === "active"
                ? showCreate
                  ? "Create your first project to start organizing work in this workspace."
                  : "Projects created by members, admins, or owners will appear here."
                : "Archived projects will appear here for future reference."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="line-clamp-1 text-base">{project.name}</CardTitle>
                  <Badge variant={project.status === "active" ? "secondary" : "outline"}>
                    {project.status === "active" ? "Active" : "Archived"}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                  {project.description ?? "No description provided."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2 pt-0">
                <span className="truncate text-xs text-[var(--muted-foreground)]">
                  By {project.creatorName}
                </span>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/workspaces/${workspaceId}/projects/${project.id}`}>
                    Open
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
