import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/features/auth/queries";
import { APP_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-white text-slate-950 dark:bg-[#0c0a16] dark:text-slate-50">
      {/* Subtle purple, lavender, and white ambient background gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_-10%,rgba(139,92,246,0.18),transparent_70%),radial-gradient(circle_at_15%_85%,rgba(196,181,253,0.22),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(167,139,250,0.18),transparent_45%)] dark:bg-[radial-gradient(ellipse_80%_55%_at_50%_-10%,rgba(139,92,246,0.24),transparent_70%),radial-gradient(circle_at_15%_85%,rgba(109,40,217,0.18),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(124,58,237,0.14),transparent_45%)]"
      />

      {/* Minimal brand & theme bar */}
      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          aria-label={`${APP_NAME} Home`}
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 dark:focus-visible:ring-violet-400"
        >
          <TeamBoardLogo className="[--primary:#7c3aed] [--primary-foreground:#ffffff] dark:[--primary:#8b5cf6] dark:[--primary-foreground:#ffffff]" />
        </Link>
        <ThemeToggle />
      </header>

      {/* Vertically centered minimal hero */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-16 sm:px-6">
        <section className="tb-animate-in mx-auto flex w-full max-w-3xl flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-xs font-medium text-violet-700 shadow-xs dark:border-violet-800/70 dark:bg-violet-950/60 dark:text-violet-300">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            PostgreSQL Row Level Security
          </span>

          <h1 className="mt-7 max-w-2xl text-4xl leading-[1.08] font-bold tracking-[-0.035em] text-slate-950 sm:text-5xl lg:text-[60px] dark:text-white">
            Plan projects clearly.
            <br />
            Ship work together.
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            A modern workspace to manage projects, track progress, and collaborate with your team
            effortlessly.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
            {user ? (
              <Button
                asChild
                size="lg"
                className="h-11 rounded-xl bg-violet-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 focus-visible:ring-violet-600 dark:bg-violet-500 dark:hover:bg-violet-400"
              >
                <Link href="/dashboard">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-xl bg-violet-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 focus-visible:ring-violet-600 dark:bg-violet-500 dark:hover:bg-violet-400"
                >
                  <Link href="/signup">
                    Create Free Account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 rounded-xl border-violet-200 bg-white px-6 text-sm font-semibold text-violet-700 shadow-xs hover:border-violet-300 hover:bg-violet-50 focus-visible:ring-violet-600 dark:border-violet-800/80 dark:bg-violet-950/30 dark:text-violet-200 dark:hover:bg-violet-950/60"
                >
                  <Link href="/login">Sign In</Link>
                </Button>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
