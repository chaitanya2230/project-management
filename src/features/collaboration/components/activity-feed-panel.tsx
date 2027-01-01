import { Activity } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/task-indicators";
import type { ActivityFeedItem } from "@/features/collaboration/queries";
import { describeActivity } from "@/features/collaboration/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ActivityFeedPanel({ items }: { items: ActivityFeedItem[] }) {
  return (
    <Card>
      <CardHeader className="border-b border-[var(--border)] pb-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Activity className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          Workspace timeline
        </CardTitle>
        <CardDescription>
          Append-only audit trail generated automatically by database triggers.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-5">
        {items.length === 0 ? (
          <EmptyState
            compact
            icon={<Activity className="h-4 w-4" aria-hidden="true" />}
            title="No recent activity recorded yet"
            description="Events will appear here as teammates create tasks, change statuses, and comment."
          />
        ) : (
          <ul className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:w-px before:bg-[var(--border)]">
            {items.map((item) => (
              <li key={item.id} className="relative flex items-start gap-3.5">
                <UserAvatar
                  name={item.actorName}
                  size="sm"
                  className="relative z-10 ring-2 ring-[var(--surface)]"
                />
                <div className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5">
                  <p className="text-sm text-[var(--foreground-secondary)]">
                    <span className="font-semibold text-[var(--foreground)]">{item.actorName}</span>{" "}
                    {describeActivity(item)}
                  </p>
                  <span className="mt-1 block font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
