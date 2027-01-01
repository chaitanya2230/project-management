import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Play, Users } from "lucide-react";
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
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/workspaces/${workspaceId}/templates`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to templates
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-3.5 w-3.5 rounded-full"
              style={{ backgroundColor: template.color ?? "#0f6e6e" }}
              aria-hidden="true"
            />
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {template.name}
            </h1>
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
          </div>
          <p className="text-sm text-[var(--muted-foreground)]">
            {template.description ?? "No description provided."}
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">
            Created by {template.creatorName} · Used {template.usageCount}{" "}
            {template.usageCount === 1 ? "time" : "times"}
          </p>
        </div>

        {allowUse ? (
          <Button asChild size="sm">
            <Link href={`/workspaces/${workspaceId}/templates/${template.id}/use`}>
              <Play className="h-4 w-4" aria-hidden="true" />
              Use template
            </Link>
          </Button>
        ) : null}
      </div>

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
