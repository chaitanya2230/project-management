import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Projects",
};

export default function WorkspaceProjectsPlaceholderPage() {
  return (
    <ModulePlaceholder
      title="Projects"
      phase="Placeholder · Phase 4"
      description="Projects for this workspace will be implemented in Phase 4 (visible to all workspace members, no project_members table)."
      icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
      plannedItems={[
        "Create, edit, archive, restore, and delete workspace projects.",
        "Role-gated editing (owner/admin any; member own created; viewer read-only).",
        "Project overview connected to live task metrics in Phase 5.",
      ]}
    />
  );
}
