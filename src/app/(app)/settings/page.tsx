import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, Settings } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getCurrentProfile } from "@/features/auth/queries";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const { user } = await getCurrentProfile();
  if (!user) {
    redirect("/login");
  }

  const { active } = await getPreferredActiveWorkspace();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        icon={<Settings className="h-5 w-5" aria-hidden="true" />}
        title="Profile & account"
        description="Manage your personal TeamBoard profile and active browser session."
      />

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Profile</h2>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Update your display name and optional avatar URL. Your account email stays private.
          </p>
        </div>
        <Card>
          <CardContent className="pt-5">
            <ProfileForm
              displayName={user.displayName}
              avatarUrl={user.avatarUrl}
              email={user.email}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 border-t border-[var(--border)] pt-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Workspace</h2>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Configure workspace name, slug, templates, and ownership controls.
          </p>
        </div>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary)]">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <CardTitle className="text-sm">
                  {active ? active.name : "Create a workspace"}
                </CardTitle>
                <CardDescription className="text-xs">
                  {active
                    ? "Open settings for your active workspace."
                    : "You do not belong to a workspace yet."}
                </CardDescription>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={active ? `/workspaces/${active.id}/settings` : "/workspaces/new"}>
                {active ? "Open" : "Create"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-6 border-t border-[var(--border)] pt-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Session</h2>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Sign out from TeamBoard on this browser.
          </p>
        </div>
        <Card>
          <CardContent className="flex items-center justify-between gap-4 pt-5">
            <p className="text-sm text-[var(--muted-foreground)]">
              Signed in as{" "}
              <span className="font-medium text-[var(--foreground)]">{user.displayName}</span>
            </p>
            <SignOutButton variant="outline" size="sm" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
