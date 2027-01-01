import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Team",
};

export default async function TeamPage() {
  const { active } = await getPreferredActiveWorkspace();
  if (active) {
    redirect(`/workspaces/${active.id}/team`);
  }

  return (
    <div className="mx-auto flex w-full max-w-xl py-8">
      <EmptyState
        className="w-full"
        icon={<Users className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />}
        title="Team management"
        description="Create or join a workspace first to manage members, roles, and single-use invites."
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
