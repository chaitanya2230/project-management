import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DiscussionDetailView } from "@/features/discussions/components/discussion-detail-view";
import { getDiscussionDetail, listDiscussionLists } from "@/features/discussions/queries";
import { ProjectSubNav } from "@/features/projects/components/project-sub-nav";
import { getWorkspaceProject } from "@/features/projects/queries";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Discussion Details",
};

export default async function DiscussionDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string; discussionId: string }>;
}) {
  const { workspaceId, projectId, discussionId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const project = await getWorkspaceProject(workspaceId, projectId);
  if (!project) notFound();

  const [detail, lists, members] = await Promise.all([
    getDiscussionDetail(workspaceId, projectId, discussionId, ctx.userId),
    listDiscussionLists(workspaceId, projectId),
    listWorkspaceMembers(workspaceId, ctx.userId),
  ]);

  if (!detail) notFound();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="-ml-2 self-start">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/workspaces/${workspaceId}/projects/${projectId}/discussions`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to discussions
          </Link>
        </Button>
      </div>

      <ProjectSubNav workspaceId={workspaceId} projectId={projectId} active="discussions" />

      <DiscussionDetailView
        workspaceId={workspaceId}
        projectId={projectId}
        projectArchived={project.status === "archived"}
        currentUserId={ctx.userId}
        userRole={ctx.workspace.role}
        detail={detail}
        lists={lists}
        members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
      />
    </div>
  );
}
