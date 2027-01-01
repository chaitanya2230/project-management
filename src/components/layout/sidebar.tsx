"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LayoutTemplate,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { TeamBoardLogo } from "@/components/shared/teamboard-logo";
import { UserAvatar } from "@/components/shared/task-indicators";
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

const WORKSPACE_NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Projects", href: "/projects", icon: FolderKanban },
      { label: "Tasks", href: "/tasks", icon: CheckSquare },
      { label: "Team", href: "/team", icon: Users },
    ],
  },
  {
    label: "Planning & Tools",
    items: [
      { label: "Calendar", href: "/calendar", icon: CalendarDays },
      { label: "Templates", href: "/templates", icon: LayoutTemplate },
      { label: "Reports", href: "/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Updates",
    items: [
      { label: "Activity", href: "/activity", icon: Activity },
      { label: "Notifications", href: "/notifications", icon: Bell },
    ],
  },
] as const;

export interface ShellUser {
  displayName: string;
  avatarUrl: string | null;
}

interface SidebarContentProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  user?: ShellUser | null;
  workspaces?: WorkspaceSummary[];
  activeWorkspace?: WorkspaceSummary | null;
}

function SidebarNavLink({
  href,
  label,
  icon: Icon,
  isActive,
  collapsed,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  isActive: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        collapsed ? "justify-center px-2" : "",
        isActive
          ? "bg-[var(--primary-subtle)] text-[var(--primary)]"
          : "text-[var(--foreground-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]",
      )}
    >
      {isActive && !collapsed ? (
        <span
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full bg-[var(--primary)]"
        />
      ) : null}
      <Icon
        className={cn(
          "h-4 w-4 shrink-0 transition-colors",
          isActive
            ? "text-[var(--primary)]"
            : "text-[var(--muted-foreground)] group-hover:text-[var(--foreground)]",
        )}
        aria-hidden="true"
      />
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </Link>
  );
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
  const settingsHref = activeWorkspace ? `/workspaces/${activeWorkspace.id}/settings` : "/settings";
  const isSettingsActive = pathname === settingsHref || pathname.startsWith(`${settingsHref}/`);

  return (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-[var(--border)] px-3.5",
          collapsed ? "justify-center px-2" : "justify-between",
        )}
      >
        <Link
          href={homeHref}
          onClick={onNavigate}
          aria-label="TeamBoard Home"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
            className="h-7 w-7 text-[var(--muted-foreground)]"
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
            className="h-7 w-7 text-[var(--muted-foreground)]"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {/* Workspace selector */}
      {user ? (
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ) : null}

      {/* Primary navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-3">
        {activeWorkspace ? (
          <div className="flex flex-col gap-5">
            {WORKSPACE_NAV_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                {!collapsed ? (
                  <p className="px-2.5 pb-0.5 text-[10.5px] font-semibold tracking-[0.06em] text-[var(--muted-foreground)] uppercase">
                    {group.label}
                  </p>
                ) : null}
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const href = `/workspaces/${activeWorkspace.id}${item.href}`;
                    const isActive = pathname === href || pathname.startsWith(`${href}/`);
                    return (
                      <li key={item.href}>
                        <SidebarNavLink
                          href={href}
                          label={item.label}
                          icon={item.icon}
                          isActive={isActive}
                          collapsed={collapsed}
                          onNavigate={onNavigate}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            <div className="flex flex-col gap-1">
              {!collapsed ? (
                <p className="px-2.5 pb-0.5 text-[10.5px] font-semibold tracking-[0.06em] text-[var(--muted-foreground)] uppercase">
                  System
                </p>
              ) : null}
              <ul className="flex flex-col gap-0.5">
                <li>
                  <SidebarNavLink
                    href={settingsHref}
                    label="Settings"
                    icon={Settings}
                    isActive={isSettingsActive}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = NAV_ICONS[item.icon];
              const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <SidebarNavLink
                    href={item.href}
                    label={item.label}
                    icon={Icon}
                    isActive={isActive}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <Separator />

      {/* Profile footer */}
      <div className={cn("p-2.5", collapsed ? "flex justify-center" : "")}>
        {user ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2 transition-colors hover:border-[var(--border-strong)]",
              collapsed ? "justify-center p-1.5" : "justify-between",
            )}
            aria-label="Signed-in user"
          >
            <Link
              href="/settings"
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <UserAvatar name={user.displayName} size="sm" />
              {!collapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                    {user.displayName}
                  </p>
                  <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                    Profile settings
                  </p>
                </div>
              ) : null}
            </Link>
            {!collapsed ? (
              <SignOutButton
                variant="ghost"
                size="icon"
                label="Sign out"
                className="h-7 w-7 text-[var(--muted-foreground)]"
              />
            ) : null}
          </div>
        ) : (
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2",
              collapsed ? "justify-center p-1.5" : "",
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
                  Sign in to continue
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
