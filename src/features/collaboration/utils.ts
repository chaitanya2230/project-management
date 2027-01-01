import type { ActivityFeedItem } from "@/features/collaboration/queries";

export function describeActivity(item: ActivityFeedItem): string {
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
