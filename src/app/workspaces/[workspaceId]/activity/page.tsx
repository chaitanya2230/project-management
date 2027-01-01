import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Activity } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ActivityFeedPanel } from "@/features/collaboration/components/activity-feed-panel";
import { listWorkspaceActivity } from "@/features/collaboration/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Activity",
};

export default async function WorkspaceActivityPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const items = await listWorkspaceActivity(workspaceId);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        icon={<Activity className="h-5 w-5" aria-hidden="true" />}
        title="Activity"
        description={`Recent task and comment events in ${ctx.workspace.name}.`}
      />
      <ActivityFeedPanel items={items} />
    </div>
  );
}
