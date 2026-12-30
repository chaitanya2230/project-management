"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { WorkspaceSwitcher } from "@/components/shared/workspace-switcher";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { WorkspaceSummary } from "@/features/workspaces/queries";
import { PRIMARY_NAV_ITEMS, type NavIconKey } from "@/lib/constants";
import { cn } from "@/lib/utils";

const NAV_ICONS: Record<NavIconKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  projects: FolderKanban,
  tasks: CheckSquare,
  team: Users,
  settings: Settings,
};

export interface ShellUser {
  displayName: string;
  avatarUrl: string | null;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TB";
  if (parts.length === 1) return (parts[0] ?? "TB").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

interface SidebarContentProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  user?: ShellUser | null;
  workspaces?: WorkspaceSummary[];
  activeWorkspace?: WorkspaceSummary | null;
}

export function SidebarContent({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  user = null,
  workspaces = [],
  activeWorkspace = null,
}: SidebarContentProps) {
  const pathname = usePathname();
  const homeHref = activeWorkspace ? `/workspaces/${activeWorkspace.id}/dashboard` : "/dashboard";

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 items-center border-b border-[var(--border)] px-4",
          collapsed ? "justify-center px-2" : "justify-between",
        )}
      >
        <Link
          href={homeHref}
          onClick={onNavigate}
          aria-label="TeamBoard Home"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <TeamBoardLogo collapsed={collapsed} />
        </Link>
        {onToggleCollapse && !collapsed ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      {onToggleCollapse && collapsed ? (
        <div className="flex justify-center border-b border-[var(--border)] py-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {user ? (
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ) : null}

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto p-3">
        <ul className="flex flex-col gap-1">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const href = activeWorkspace
              ? `/workspaces/${activeWorkspace.id}${item.href}`
              : item.href;
            const isActive = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                    collapsed ? "justify-center px-2" : "",
                    isActive
                      ? "bg-[var(--primary-subtle)] text-[var(--primary)]"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Separator />

      <div className={cn("p-3", collapsed ? "flex justify-center" : "")}>
        {user ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-2.5 py-2",
              collapsed ? "justify-center px-2" : "justify-between",
            )}
            aria-label="Signed-in user"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-subtle)] text-xs font-semibold text-[var(--primary)]">
                {getInitials(user.displayName)}
              </span>
              {!collapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[var(--foreground)]">
                    {user.displayName}
                  </p>
                  <Link
                    href="/settings"
                    onClick={onNavigate}
                    className="text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:underline"
                  >
                    Profile settings
                  </Link>
                </div>
              ) : null}
            </div>
            {!collapsed ? <SignOutButton variant="ghost" size="icon" label="Sign out" /> : null}
          </div>
        ) : (
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-lg bg-[var(--surface-muted)] px-2.5 py-2",
              collapsed ? "justify-center px-2" : "",
            )}
            aria-label="User profile placeholder"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)]">
              <UserRound className="h-4 w-4" aria-hidden="true" />
            </span>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[var(--foreground)]">
                  Not signed in
                </p>
                <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                  Auth in Phase 2
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
