import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CreateProjectFromTemplateWizard } from "@/features/templates/components/create-project-from-template-wizard";
import { getWorkspaceTemplate } from "@/features/templates/queries";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { canUseTemplate } from "@/lib/auth/permissions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Create Project From Template",
};

export default async function UseTemplatePage({
  params,
}: {
  params: Promise<{ workspaceId: string; templateId: string }>;
}) {
  const { workspaceId, templateId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const template = await getWorkspaceTemplate(workspaceId, templateId);
  if (!template) notFound();

  if (
    !canUseTemplate({
      actorRole: ctx.workspace.role,
      actorUserId: ctx.userId,
      templateCreatedBy: template.createdBy,
      visibility: template.visibility,
      isArchived: Boolean(template.archivedAt),
    })
  ) {
    notFound();
  }

  const members = await listWorkspaceMembers(workspaceId, ctx.userId);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/workspaces/${workspaceId}/templates`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to templates
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Create Project from Template
        </h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          Using <strong>{template.name}</strong> in {ctx.workspace.name}.
        </p>
      </div>

      <CreateProjectFromTemplateWizard
        workspaceId={workspaceId}
        workspaceName={ctx.workspace.name}
        template={template}
        members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
      />
    </div>
  );
}
