import type { Metadata } from "next";
import { CheckSquare } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Tasks",
};

export default function WorkspaceTasksPlaceholderPage() {
  return (
    <ModulePlaceholder
      title="Tasks"
      phase="Placeholder · Phase 5"
      description="Task lists, basic URL-synced filters, and the 3-column Kanban board will connect here in Phase 5."
      icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
      plannedItems={[
        "Task CRUD with assignee, status (todo / in_progress / done), priority, and due date.",
        "Filtered task list with pagination.",
        "Drag-and-drop Kanban board with accessible move controls.",
      ]}
    />
  );
}
