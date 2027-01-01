import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link2, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InviteManager } from "@/features/invites/components/invite-manager";
import { listWorkspaceInvites } from "@/features/invites/queries";
import { MemberManagement } from "@/features/workspaces/components/member-management";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { getAllowedInviteRoles } from "@/lib/auth/permissions";

export const metadata: Metadata = {
  title: "Team",
};

interface WorkspaceTeamPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function WorkspaceTeamPage({ params }: WorkspaceTeamPageProps) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const members = await listWorkspaceMembers(workspaceId, ctx.userId);
  const canManageInvites = getAllowedInviteRoles(ctx.workspace.role).length > 0;
  const invites = canManageInvites ? await listWorkspaceInvites(workspaceId) : [];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        icon={<Users className="h-5 w-5" aria-hidden="true" />}
        title="Team"
        description={`Members of ${ctx.workspace.name}. Email addresses are private and never shown here.`}
      />

      <Card>
        <CardHeader className="border-b border-[var(--border)] pb-4">
          <CardTitle>Members ({members.length})</CardTitle>
          <CardDescription>
            Roles are enforced both on the server and in PostgreSQL Row Level Security.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <MemberManagement
            workspaceId={workspaceId}
            actorRole={ctx.workspace.role}
            members={members}
          />
        </CardContent>
      </Card>

      {canManageInvites ? (
        <Card>
          <CardHeader className="border-b border-[var(--border)] pb-4">
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Copyable invite links
            </CardTitle>
            <CardDescription>
              Single-use links that expire in 7 days. Only SHA-256 hashes are stored in the
              database.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <InviteManager
              workspaceId={workspaceId}
              actorRole={ctx.workspace.role}
              invites={invites}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
