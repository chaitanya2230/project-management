import type { Metadata } from "next";
import Link from "next/link";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { AUTH_MESSAGES } from "@/features/auth/errors";
import { getCurrentUser } from "@/features/auth/queries";
import { AcceptInviteCard } from "@/features/invites/components/accept-invite-card";
import { previewInviteByRawToken } from "@/features/invites/queries";
import { isPlausibleRawToken } from "@/features/invites/tokens";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Workspace invitation",
};

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;
  const configured = isSupabaseConfigured();
  const user = configured ? await getCurrentUser() : null;
  const validFormat = isPlausibleRawToken(token);
  const safeNext = validFormat ? `/invite/${token}` : "/dashboard";

  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--background)] px-4 py-6 sm:px-6">
      <div
        aria-hidden="true"
        className="tb-dot-grid pointer-events-none fixed inset-0 opacity-35 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]"
      />
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" aria-label="TeamBoard Home" className="rounded-lg">
          <TeamBoardLogo />
        </Link>
        <ThemeToggle />
      </header>

      <main className="tb-animate-in relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center justify-center py-10">
        {!configured ? (
          <AuthCard
            title="Workspace invitation"
            description="Authentication must be configured before accepting invitations."
          >
            <Alert variant="warning" role="alert">
              <span>{AUTH_MESSAGES.configRequired}</span>
            </Alert>
          </AuthCard>
        ) : !validFormat ? (
          <AuthCard
            title="Invalid invitation link"
            description="This link is malformed or no longer valid."
            footer={
              <Link href="/dashboard" className="font-medium text-[var(--primary)] hover:underline">
                Return to TeamBoard
              </Link>
            }
          >
            <Alert variant="destructive" role="alert">
              <span>Ask a workspace owner or admin to generate a fresh invite link.</span>
            </Alert>
          </AuthCard>
        ) : !user ? (
          <AuthCard
            title="Join a TeamBoard workspace"
            description="Sign in or create an account to preview and accept this invitation."
          >
            <div className="flex flex-col gap-2.5">
              <Button asChild size="lg" className="w-full">
                <Link href={`/login?next=${encodeURIComponent(safeNext)}`}>
                  Sign in to continue
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link href={`/signup?next=${encodeURIComponent(safeNext)}`}>Create an account</Link>
              </Button>
            </div>
          </AuthCard>
        ) : (
          <AuthCard
            title="Workspace invitation"
            description="Review the workspace and role before joining."
          >
            <AcceptInviteCard rawToken={token} preview={await previewInviteByRawToken(token)} />
          </AuthCard>
        )}
      </main>
    </div>
  );
}
