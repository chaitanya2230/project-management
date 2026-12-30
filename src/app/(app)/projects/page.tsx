import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Projects",
};

export default function ProjectsPage() {
  return (
    <ModulePlaceholder
      title="Projects"
      phase="Placeholder · Phase 4"
      description="Workspace projects will live here after authentication, workspaces, and invites are in place."
      icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
      plannedItems={[
        "Active and archived project views visible to all workspace members.",
        "Create, edit, archive, restore, and delete controls enforced by server checks and RLS.",
        "Project overview tab with live progress counts once tasks ship in Phase 5.",
      ]}
    />
  );
}
