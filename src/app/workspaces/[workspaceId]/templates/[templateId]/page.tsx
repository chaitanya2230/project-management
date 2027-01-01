import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Play, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TemplatePreviewContent } from "@/features/templates/components/template-preview-content";
import { TemplateStructureEditor } from "@/features/templates/components/template-structure-editor";
import { getWorkspaceTemplate } from "@/features/templates/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { canEditTemplate, canUseTemplate } from "@/lib/auth/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Template Details",
};

export default async function TemplateDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; templateId: string }>;
}) {
  const { workspaceId, templateId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const template = await getWorkspaceTemplate(workspaceId, templateId);
  if (!template) notFound();

  const allowEdit = canEditTemplate({
    actorRole: ctx.workspace.role,
    actorUserId: ctx.userId,
    templateCreatedBy: template.createdBy,
    visibility: template.visibility,
  });
  const allowUse = canUseTemplate({
    actorRole: ctx.workspace.role,
    actorUserId: ctx.userId,
    templateCreatedBy: template.createdBy,
    visibility: template.visibility,
    isArchived: Boolean(template.archivedAt),
  });

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        backLink={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/workspaces/${workspaceId}/templates`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to templates
            </Link>
          </Button>
        }
        icon={
          <span
            className="h-4 w-4 rounded-full ring-2 ring-black/10 dark:ring-white/15"
            style={{ backgroundColor: template.color ?? "#0b6b6a" }}
            aria-hidden="true"
          />
        }
        title={template.name}
        description={`${template.description ?? "No description provided."} · Created by ${template.creatorName} · Used ${template.usageCount} ${template.usageCount === 1 ? "time" : "times"}`}
        badge={
          <>
            <Badge variant={template.visibility === "private" ? "warning" : "secondary"}>
              {template.visibility === "private" ? (
                <Lock className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Users className="h-3 w-3" aria-hidden="true" />
              )}
              {template.visibility === "private" ? "Private" : "Workspace"}
            </Badge>
            <Badge variant="outline">{template.category}</Badge>
            {template.archivedAt ? <Badge variant="destructive">Archived</Badge> : null}
          </>
        }
        actions={
          allowUse ? (
            <Button asChild size="sm">
              <Link href={`/workspaces/${workspaceId}/templates/${template.id}/use`}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Use template
              </Link>
            </Button>
          ) : null
        }
      />

      {allowEdit && !template.archivedAt ? (
        <TemplateStructureEditor
          workspaceId={workspaceId}
          template={template}
          isCreator={template.createdBy === ctx.userId}
        />
      ) : (
        <TemplatePreviewContent template={template} />
      )}
    </div>
  );
}
