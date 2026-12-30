import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getCurrentProfile } from "@/features/auth/queries";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const { user } = await getCurrentProfile();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
          <Settings className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Settings
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Manage your personal TeamBoard profile and session.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>
            Update your display name and optional avatar URL. Your email address stays private.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            displayName={user.displayName}
            avatarUrl={user.avatarUrl}
            email={user.email}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
          <CardDescription>Sign out from TeamBoard on this browser.</CardDescription>
        </CardHeader>
        <CardContent>
          <SignOutButton />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Workspace settings</CardTitle>
            <Badge variant="secondary">Phase 3</Badge>
          </div>
          <CardDescription>
            Workspace creation, rename, ownership transfer, and owner-only deletion arrive in Phase
            3.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
