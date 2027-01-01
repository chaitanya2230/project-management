import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LayoutTemplate } from "lucide-react";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { TemplatesDashboard } from "@/features/templates/components/templates-dashboard";
import { listWorkspaceTemplates } from "@/features/templates/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Project Templates",
};

interface TemplatesPageProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ create?: string; mode?: string; projectId?: string }>;
}

export default async function WorkspaceTemplatesPage({ params, searchParams }: TemplatesPageProps) {
  const { workspaceId } = await params;
  const query = await searchParams;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const [templates, projects] = await Promise.all([
    listWorkspaceTemplates(workspaceId),
    listWorkspaceProjects(workspaceId, "active"),
  ]);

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <LayoutTemplate className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Project Templates
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              Reusable project structures for {ctx.workspace.name}. Private templates are visible
              only to you.
            </p>
          </div>
        </div>
      </div>

      <TemplatesDashboard
        workspaceId={workspaceId}
        currentUserId={ctx.userId}
        userRole={ctx.workspace.role}
        templates={templates}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        defaultCreateOpen={query.create === "1"}
        defaultCreateMode={query.mode === "from_project" ? "from_project" : "blank"}
        defaultProjectId={query.projectId}
      />
    </div>
  );
}
