import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { TemplatesDashboard } from "@/features/templates/components/templates-dashboard";
import {
  listRecentlyUsedTemplateIds,
  listWorkspaceTemplates,
} from "@/features/templates/queries";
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

  const [templates, projects, recentlyUsedIds] = await Promise.all([
    listWorkspaceTemplates(workspaceId),
    listWorkspaceProjects(workspaceId, "active"),
    listRecentlyUsedTemplateIds(workspaceId),
  ]);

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
        icon={<LayoutTemplate className="h-5 w-5" aria-hidden="true" />}
        title="Project Templates"
        description={`Reusable project structures for ${ctx.workspace.name}. Private templates are visible only to you.`}
      />

      <TemplatesDashboard
        workspaceId={workspaceId}
        currentUserId={ctx.userId}
        userRole={ctx.workspace.role}
        templates={templates}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        recentlyUsedIds={recentlyUsedIds}
        defaultCreateOpen={query.create === "1"}
        defaultCreateMode={query.mode === "from_project" ? "from_project" : "blank"}
        defaultProjectId={query.projectId}
      />
    </div>
  );
}
