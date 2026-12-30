import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentProfile } from "@/features/auth/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

interface WorkspaceLayoutProps {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}

export default async function WorkspaceLayout({ children, params }: WorkspaceLayoutProps) {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=config_required");
  }

  const { user } = await getCurrentProfile();
  if (!user) {
    redirect("/login");
  }

  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) {
    notFound();
  }

  return (
    <AppShell
      user={{ displayName: user.displayName, avatarUrl: user.avatarUrl }}
      workspaces={ctx.workspaces}
      activeWorkspace={ctx.workspace}
    >
      {children}
    </AppShell>
  );
}
