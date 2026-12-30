import { Activity } from "lucide-react";
import type { ActivityFeedItem } from "@/features/collaboration/queries";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function describeActivity(item: ActivityFeedItem): string {
  const title = typeof item.metadata.title === "string" ? item.metadata.title : null;
  const taskTitle = typeof item.metadata.task_title === "string" ? item.metadata.task_title : null;
  switch (item.action) {
    case "task.created":
      return `created task${title ? ` “${title}”` : ""}`;
    case "task.status_changed": {
      const to = typeof item.metadata.to === "string" ? item.metadata.to : "";
      return `moved task${title ? ` “${title}”` : ""}${to ? ` to ${to.replace("_", " ")}` : ""}`;
    }
    case "comment.created":
      return `commented on${taskTitle ? ` “${taskTitle}”` : " a task"}`;
    default:
      return item.action.replace(".", " ");
  }
}

export function ActivityFeedPanel({ items }: { items: ActivityFeedItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          Workspace Activity
        </CardTitle>
        <CardDescription>
          Append-only audit trail generated automatically by database triggers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">
            No recent activity recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-0.5 py-3">
                <p className="text-sm text-[var(--foreground)]">
                  <span className="font-medium">{item.actorName}</span> {describeActivity(item)}
                </p>
                <span className="text-xs text-[var(--muted-foreground)]">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
