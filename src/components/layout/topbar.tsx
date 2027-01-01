"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, Menu, UserRound } from "lucide-react";
import { type ShellUser } from "@/components/layout/sidebar";
import { UserAvatar } from "@/components/shared/task-indicators";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { WorkspaceSummary } from "@/features/workspaces/queries";

interface TopbarProps {
  onOpenMobileMenu: () => void;
  user?: ShellUser | null;
  activeWorkspace?: WorkspaceSummary | null;
}

const SECTION_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  tasks: "Tasks",
  team: "Team",
  settings: "Settings",
  calendar: "Calendar",
  templates: "Templates",
  reports: "Reports",
  activity: "Activity",
  notifications: "Notifications",
  discussions: "Discussions",
  new: "New Workspace",
};

function getBreadcrumbs(
  pathname: string,
  activeWorkspace: WorkspaceSummary | null,
): { section: string; detail: string | null } {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "workspaces" && parts[1] === "new") {
    return { section: "New Workspace", detail: null };
  }
  if (parts[0] === "workspaces" && parts[2]) {
    const primary = SECTION_LABELS[parts[2]] ?? parts[2];
    if (parts[2] === "projects" && parts[3]) {
      const sub = parts[4] ? (SECTION_LABELS[parts[4]] ?? parts[4]) : "Overview";
      return { section: primary, detail: sub };
    }
    if (parts[2] === "templates" && parts[3]) {
      return { section: primary, detail: parts[4] === "use" ? "Create Project" : "Details" };
    }
    return { section: primary, detail: null };
  }
  const top = parts[0];
  if (top && SECTION_LABELS[top]) {
    return { section: SECTION_LABELS[top], detail: null };
  }
  return { section: activeWorkspace ? "Dashboard" : "Workspace", detail: null };
}

export function Topbar({ onOpenMobileMenu, user = null, activeWorkspace = null }: TopbarProps) {
  const pathname = usePathname();
  const { section, detail } = getBreadcrumbs(pathname, activeWorkspace);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)]/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <span className="hidden truncate text-[var(--muted-foreground)] sm:inline">
            {activeWorkspace ? activeWorkspace.name : "TeamBoard"}
          </span>
          <ChevronRight
            className="hidden h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]/60 sm:inline"
            aria-hidden="true"
          />
          <span
            className={
              detail
                ? "hidden truncate text-[var(--muted-foreground)] md:inline"
                : "truncate font-semibold text-[var(--foreground)]"
            }
          >
            {section}
          </span>
          {detail ? (
            <>
              <ChevronRight
                className="hidden h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]/60 md:inline"
                aria-hidden="true"
              />
              <span className="truncate font-semibold text-[var(--foreground)]">{detail}</span>
            </>
          ) : null}
        </nav>
      </div>

      <div className="flex items-center gap-1.5">
        {activeWorkspace ? (
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <Link
              href={`/workspaces/${activeWorkspace.id}/notifications`}
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : null}

        <ThemeToggle />

        {user ? (
          <>
            <span className="mx-1 hidden h-5 w-px bg-[var(--border)] sm:block" aria-hidden="true" />
            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] py-1 pr-3 pl-1 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              aria-label="Profile settings"
            >
              <UserAvatar name={user.displayName} size="xs" className="h-6 w-6 text-[11px]" />
              <span className="hidden max-w-32 truncate sm:inline">{user.displayName}</span>
            </Link>
            <div className="hidden sm:block">
              <SignOutButton
                variant="ghost"
                size="sm"
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              />
            </div>
          </>
        ) : (
          <div
            className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] py-1 pr-3 pl-1 text-xs font-medium text-[var(--muted-foreground)]"
            aria-label="Profile placeholder"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--muted-foreground)]">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="hidden sm:inline">Guest</span>
          </div>
        )}
      </div>
    </header>
  );
}
