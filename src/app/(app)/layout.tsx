import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentProfile } from "@/features/auth/queries";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=config_required");
  }

  const { user } = await getCurrentProfile();
  if (!user) {
    redirect("/login");
  }

  const { active, workspaces } = await getPreferredActiveWorkspace();

  return (
    <AppShell
      user={{ displayName: user.displayName, avatarUrl: user.avatarUrl }}
      workspaces={workspaces}
      activeWorkspace={active}
    >
      {children}
    </AppShell>
  );
}
