import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FolderKanban, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Projects",
};

export default async function ProjectsPage() {
  const { active } = await getPreferredActiveWorkspace();
  if (active) {
    redirect(`/workspaces/${active.id}/projects`);
  }

  return (
    <div className="mx-auto flex w-full max-w-xl py-8">
      <EmptyState
        className="w-full"
        icon={<FolderKanban className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />}
        title="Projects"
        description="Create or join a workspace first to create, view, edit, and archive projects."
        action={
          <Button asChild>
            <Link href="/workspaces/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create workspace
            </Link>
          </Button>
        }
      />
    </div>
  );
}
