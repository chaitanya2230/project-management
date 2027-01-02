import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { CreateProjectFromTemplateWizard } from "@/features/templates/components/create-project-from-template-wizard";
import { getWorkspaceTemplate } from "@/features/templates/queries";
import {
  getWorkspaceContext,
  listUserWorkspaces,
  listWorkspaceMembers,
} from "@/features/workspaces/queries";
import { canCreateProject, canUseTemplate } from "@/lib/auth/permissions";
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
  if (!template || template.pendingDbSeed) notFound();

  if (
    !canUseTemplate({
      actorRole: ctx.workspace.role,
      actorUserId: ctx.userId,
      templateCreatedBy: template.createdBy,
      visibility: template.visibility,
      isArchived: Boolean(template.archivedAt),
      isSystem: template.isSystem,
    })
  ) {
    notFound();
  }

  const [members, allWorkspaces] = await Promise.all([
    listWorkspaceMembers(workspaceId, ctx.userId),
    listUserWorkspaces(),
  ]);

  const eligibleWorkspaces = template.isSystem
    ? allWorkspaces
        .filter((ws) => canCreateProject(ws.role))
        .map((ws) => ({ id: ws.id, name: ws.name }))
    : [{ id: workspaceId, name: ctx.workspace.name }];
  const defaultStartDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        backLink={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/workspaces/${workspaceId}/templates`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to templates
            </Link>
          </Button>
        }
        icon={<LayoutTemplate className="h-5 w-5" aria-hidden="true" />}
        title="Create Project from Template"
        description={`Using ${template.name} in ${ctx.workspace.name}.`}
      />

      <CreateProjectFromTemplateWizard
        workspaceId={workspaceId}
        workspaceName={ctx.workspace.name}
        eligibleWorkspaces={eligibleWorkspaces}
        defaultStartDate={defaultStartDate}
        template={template}
        members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
      />
    </div>
  );
}
