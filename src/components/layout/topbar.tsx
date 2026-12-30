"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, UserRound } from "lucide-react";
import { getInitials, type ShellUser } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { WorkspaceSummary } from "@/features/workspaces/queries";
import { PRIMARY_NAV_ITEMS } from "@/lib/constants";

interface TopbarProps {
  onOpenMobileMenu: () => void;
  user?: ShellUser | null;
  activeWorkspace?: WorkspaceSummary | null;
}

export function Topbar({ onOpenMobileMenu, user = null, activeWorkspace = null }: TopbarProps) {
  const pathname = usePathname();
  const activeItem = PRIMARY_NAV_ITEMS.find((item) => {
    const target = activeWorkspace ? `/workspaces/${activeWorkspace.id}${item.href}` : item.href;
    return pathname === target || pathname.startsWith(`${target}/`);
  });
  const currentTitle = activeItem?.label ?? "Workspace";

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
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
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden truncate text-[var(--muted-foreground)] sm:inline">
            {activeWorkspace ? activeWorkspace.name : "TeamBoard"}
          </span>
          <span className="hidden text-[var(--muted-foreground)] sm:inline" aria-hidden="true">
            /
          </span>
          <span className="truncate font-medium text-[var(--foreground)]">{currentTitle}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        {user ? (
          <>
            <Link
              href="/settings"
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] py-1 pr-3 pl-1 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              aria-label="Profile settings"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--primary-subtle)] text-[11px] font-semibold text-[var(--primary)]">
                {getInitials(user.displayName)}
              </span>
              <span className="hidden max-w-32 truncate sm:inline">{user.displayName}</span>
            </Link>
            <div className="hidden sm:block">
              <SignOutButton variant="ghost" size="sm" />
            </div>
          </>
        ) : (
          <div
            className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] py-1 pr-3 pl-1 text-xs font-medium text-[var(--muted-foreground)]"
            aria-label="Profile placeholder"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--muted-foreground)]">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="hidden sm:inline">Account (Phase 2)</span>
          </div>
        )}
      </div>
    </header>
  );
}
