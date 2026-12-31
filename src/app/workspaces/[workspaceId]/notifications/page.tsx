import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Notifications
        </h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          Personal updates for {ctx.workspace.name}.
        </p>
      </div>
      <NotificationsPanel workspaceId={workspaceId} items={notifications} />
    </div>
  );
}
