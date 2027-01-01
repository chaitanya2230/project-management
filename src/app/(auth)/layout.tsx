import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { APP_NAME } from "@/lib/constants";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-white text-slate-950 dark:bg-[#0c0a16] dark:text-slate-50">
      {/* Matching soft purple, lavender, and white ambient background gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_-8%,rgba(139,92,246,0.16),transparent_70%),radial-gradient(circle_at_12%_88%,rgba(196,181,253,0.2),transparent_42%),radial-gradient(circle_at_88%_82%,rgba(167,139,250,0.16),transparent_42%)] dark:bg-[radial-gradient(ellipse_75%_50%_at_50%_-8%,rgba(139,92,246,0.22),transparent_70%),radial-gradient(circle_at_12%_88%,rgba(109,40,217,0.18),transparent_42%),radial-gradient(circle_at_88%_82%,rgba(124,58,237,0.14),transparent_42%)]"
      />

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

      <main className="tb-animate-in relative z-10 flex flex-1 flex-col items-center justify-center gap-6 px-4 pt-2 pb-14 sm:px-6">
        {children}
        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
          Protected by Supabase Auth &amp; PostgreSQL Row Level Security
        </p>
      </main>
    </div>
  );
}
