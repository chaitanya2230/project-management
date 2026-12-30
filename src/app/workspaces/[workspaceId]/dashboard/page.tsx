import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, LayoutDashboard, Settings, Users } from "lucide-react";
import { RoleBadge } from "@/components/shared/role-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Dashboard",
};

interface WorkspaceDashboardProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ notice?: string }>;
}

export default async function WorkspaceDashboardPage({
  params,
  searchParams,
}: WorkspaceDashboardProps) {
  const { workspaceId } = await params;
  const query = await searchParams;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const members = await listWorkspaceMembers(workspaceId, ctx.userId);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {query.notice === "password_updated" ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your password has been updated.</span>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              {ctx.workspace.name}
            </h1>
            <p className="text-xs font-mono text-[var(--muted-foreground)]">
              /{ctx.workspace.slug}
            </p>
          </div>
        </div>
        <RoleBadge role={ctx.workspace.role} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Team &amp; Invites
            </CardTitle>
            <CardDescription>
              {members.length} {members.length === 1 ? "member" : "members"} in this workspace.
              Teammate emails stay private.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/team`}>
                Manage team
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Workspace Settings
            </CardTitle>
            <CardDescription>
              Rename workspace, update slug, or manage owner controls.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspaces/${workspaceId}/settings`}>
                Open settings
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Projects &amp; Tasks</CardTitle>
            <Badge variant="secondary">Phases 4 &amp; 5</Badge>
          </div>
          <CardDescription>
            Project creation, task lists, basic filters, and the 3-column Kanban board will connect
            here in Phases 4 and 5. No mock statistics are displayed.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
