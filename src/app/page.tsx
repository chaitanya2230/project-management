import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/features/auth/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="flex min-h-screen flex-col bg-[var(--background)] px-4 py-6 sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <TeamBoardLogo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Button asChild size="sm">
              <Link href="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
          )}
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center py-12">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <div className="mb-2">
              <Badge>Phase 2 · Authentication &amp; Profiles</Badge>
            </div>
            <CardTitle className="text-2xl">Welcome to TeamBoard</CardTitle>
            <CardDescription>
              Organize workspaces, projects, and tasks in one calm, secure platform. Sign in or
              create an account to continue. Workspaces, invites, projects, and tasks arrive in
              Phases 3–5.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {user ? (
              <Button asChild>
                <Link href="/dashboard">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild>
                  <Link href="/signup">
                    Create account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/login">Sign in</Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
