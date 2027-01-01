import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, LayoutTemplate, Settings, UserRound } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        icon={<Settings className="h-5 w-5" aria-hidden="true" />}
        title="Workspace settings"
        description={ctx.workspace.name}
        badge={<RoleBadge role={ctx.workspace.role} />}
      />

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">General</h2>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Update the display name and URL slug for this workspace.
          </p>
        </div>
        <Card>
          <CardContent className="pt-5">
            <UpdateWorkspaceForm
              workspaceId={ctx.workspace.id}
              name={ctx.workspace.name}
              slug={ctx.workspace.slug}
              canEdit={canEdit}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 border-t border-[var(--border)] pt-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Modules &amp; Account</h2>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Manage reusable blueprints or your personal account settings.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary)]">
                  <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle className="text-sm">Project Templates</CardTitle>
                  <CardDescription className="text-xs">
                    Create, duplicate, preview, and manage reusable project blueprints.
                  </CardDescription>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={`/workspaces/${workspaceId}/templates`}>
                  Open
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle className="text-sm">Personal profile</CardTitle>
                  <CardDescription className="text-xs">
                    Edit your display name, avatar URL, or sign out from TeamBoard.
                  </CardDescription>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/settings">
                  Open
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardHeader>
          </Card>
        </div>
      </div>

      {canDelete ? (
        <div className="grid gap-6 border-t border-[var(--border)] pt-6 md:grid-cols-[220px_1fr]">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[var(--destructive)]">Danger zone</h2>
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
              Permanently removes this workspace, its projects, tasks, memberships, and invites.
            </p>
          </div>
          <Card className="border-[var(--destructive-border)]">
            <CardHeader className="border-b border-[var(--destructive-border)]/60 bg-[var(--destructive-subtle)]/40 pb-4">
              <CardTitle className="text-sm text-[var(--destructive)]">Delete workspace</CardTitle>
              <CardDescription className="text-xs">This action cannot be undone.</CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <DeleteWorkspaceForm
                workspaceId={ctx.workspace.id}
                workspaceName={ctx.workspace.name}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
