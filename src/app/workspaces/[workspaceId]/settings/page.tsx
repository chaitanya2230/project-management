import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LayoutTemplate, Settings } from "lucide-react";
import { RoleBadge } from "@/components/shared/role-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DeleteWorkspaceForm,
  UpdateWorkspaceForm,
} from "@/features/workspaces/components/workspace-settings-forms";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { canDeleteWorkspace, canUpdateWorkspace } from "@/lib/auth/permissions";

export const metadata: Metadata = {
  title: "Workspace settings",
};

interface WorkspaceSettingsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function WorkspaceSettingsPage({ params }: WorkspaceSettingsPageProps) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const canEdit = canUpdateWorkspace(ctx.workspace.role);
  const canDelete = canDeleteWorkspace(ctx.workspace.role);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Workspace settings
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">{ctx.workspace.name}</p>
          </div>
        </div>
        <RoleBadge role={ctx.workspace.role} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>
            Update the display name and URL slug for this workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UpdateWorkspaceForm
            workspaceId={ctx.workspace.id}
            name={ctx.workspace.name}
            slug={ctx.workspace.slug}
            canEdit={canEdit}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutTemplate className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            Manage System — Project Templates
          </CardTitle>
          <CardDescription>
            Create, duplicate, preview, archive, and manage reusable project blueprints for this
            workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" size="sm">
            <Link href={`/workspaces/${workspaceId}/templates`}>Open project templates</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Personal account &amp; profile</CardTitle>
          <CardDescription>
            Edit your display name, avatar URL, or sign out from your TeamBoard account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" size="sm">
            <Link href="/settings">Open personal profile settings</Link>
          </Button>
        </CardContent>
      </Card>

      {canDelete ? (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader>
            <CardTitle className="text-[var(--destructive)]">Danger zone</CardTitle>
            <CardDescription>
              Deleting a workspace permanently removes its memberships and invitations. This action
              cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteWorkspaceForm
              workspaceId={ctx.workspace.id}
              workspaceName={ctx.workspace.name}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
