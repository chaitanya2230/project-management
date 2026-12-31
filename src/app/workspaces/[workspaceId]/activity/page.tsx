import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Activity
        </h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          Recent task and comment events in {ctx.workspace.name}.
        </p>
      </div>
      <ActivityFeedPanel items={items} />
    </div>
  );
}
