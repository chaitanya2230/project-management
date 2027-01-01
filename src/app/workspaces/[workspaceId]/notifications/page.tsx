import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bell } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationsPanel } from "@/features/collaboration/components/notifications-panel";
import { listUserNotifications } from "@/features/collaboration/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Notifications",
};

export default async function WorkspaceNotificationsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const notifications = await listUserNotifications(workspaceId);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        icon={<Bell className="h-5 w-5" aria-hidden="true" />}
        title="Notifications"
        description={`Personal updates for ${ctx.workspace.name}.`}
      />
      <NotificationsPanel workspaceId={workspaceId} items={notifications} />
    </div>
  );
}
