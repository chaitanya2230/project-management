import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/features/auth/queries";
import { CreateWorkspaceForm } from "@/features/workspaces/components/create-workspace-form";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create workspace",
};

export default async function NewWorkspacePage() {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=config_required");
  }

  const { user } = await getCurrentProfile();
  if (!user) {
    redirect("/login?next=/workspaces/new");
  }

  const { active, workspaces } = await getPreferredActiveWorkspace();

  return (
    <AppShell
      user={{ displayName: user.displayName, avatarUrl: user.avatarUrl }}
      workspaces={workspaces}
      activeWorkspace={active}
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <PageHeader
          icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
          title="Create a workspace"
          description="You will automatically become the Owner of this workspace."
        />

        <Card>
          <CardHeader className="border-b border-[var(--border)] pb-4">
            <CardTitle>Workspace details</CardTitle>
            <CardDescription>
              Every workspace isolates its own members, invitations, projects, and tasks.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <CreateWorkspaceForm />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
