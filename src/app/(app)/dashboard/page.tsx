import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, CheckCircle2, Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPreferredActiveWorkspace } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Dashboard",
};

interface DashboardPageProps {
  searchParams: Promise<{ notice?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const { active } = await getPreferredActiveWorkspace();

  if (active) {
    const suffix = params.notice === "password_updated" ? "?notice=password_updated" : "";
    redirect(`/workspaces/${active.id}/dashboard${suffix}`);
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      {params.notice === "password_updated" ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your password has been updated.</span>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle>No workspace yet</CardTitle>
          <CardDescription>
            Create your first workspace to collaborate with your team, or open a copyable invite
            link from a workspace owner or admin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/workspaces/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create your first workspace
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
