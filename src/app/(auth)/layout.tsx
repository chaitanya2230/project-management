import Link from "next/link";
import { KeyRound, ShieldCheck, Users } from "lucide-react";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { APP_NAME } from "@/lib/constants";

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: "Tenant isolation by default",
    text: "Every workspace boundary is enforced by PostgreSQL Row Level Security and server-side checks.",
  },
  {
    icon: KeyRound,
    title: "Single-use 7-day invitations",
    text: "Only SHA-256 token hashes are stored, keeping invite links safe against replay or leakage.",
  },
  {
    icon: Users,
    title: "Private teammate emails",
    text: "Member directories show display names and roles — account emails stay strictly private.",
  },
] as const;

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="grid min-h-screen bg-[var(--background)] lg:grid-cols-[1fr_1.05fr]">
      {/* Desktop brand rail */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--border)] bg-[var(--surface)] p-10 lg:flex">
        <div
          aria-hidden="true"
          className="tb-dot-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_80%)]"
        />
        <div className="relative z-10">
          <Link
            href="/"
            aria-label={`${APP_NAME} Home`}
            className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <TeamBoardLogo />
          </Link>
        </div>

        <div className="relative z-10 flex max-w-md flex-col gap-8">
          <div className="space-y-3">
            <h2 className="text-3xl leading-[1.15] font-semibold tracking-[-0.03em] text-[var(--foreground)]">
              Quiet clarity for teams shipping real work.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              Organize projects, tasks, Kanban boards, schedules, and team discussions in one secure
              multi-tenant workspace.
            </p>
          </div>

          <ul className="flex flex-col gap-5">
            {TRUST_POINTS.map((point) => {
              const Icon = point.icon;
              return (
                <li key={point.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--foreground)]">{point.title}</p>
                    <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                      {point.text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-[var(--muted-foreground)]">
          {APP_NAME} · Secure project &amp; team collaboration
        </p>
      </aside>

      {/* Form side */}
      <div className="flex min-h-screen flex-col px-4 py-6 sm:px-8">
        <header className="flex items-center justify-between lg:justify-end">
          <Link
            href="/"
            aria-label={`${APP_NAME} Home`}
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] lg:hidden"
          >
            <TeamBoardLogo />
          </Link>
          <ThemeToggle />
        </header>

        <main className="tb-animate-in flex flex-1 items-center justify-center py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
