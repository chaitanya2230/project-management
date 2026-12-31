import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Tasks",
};

export default async function TasksPage() {
  const { active } = await getPreferredActiveWorkspace();
  if (active) {
    redirect(`/workspaces/${active.id}/tasks`);
  }

  return (
    <div className="mx-auto flex w-full max-w-xl">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <CheckSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle>Tasks &amp; Kanban</CardTitle>
          <CardDescription>
            Create or join a workspace first to manage tasks, filters, and the Kanban board.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/workspaces/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create workspace
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
