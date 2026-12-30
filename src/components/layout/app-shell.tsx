"use client";

import * as React from "react";
import { SidebarContent, type ShellUser } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { WorkspaceSummary } from "@/features/workspaces/queries";
import { useSidebarCollapsed } from "@/hooks/use-sidebar-collapsed";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  user?: ShellUser | null;
  workspaces?: WorkspaceSummary[];
  activeWorkspace?: WorkspaceSummary | null;
}

export function AppShell({
  children,
  user = null,
  workspaces = [],
  activeWorkspace = null,
}: AppShellProps) {
  const { collapsed, toggleCollapsed } = useSidebarCollapsed();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen w-full bg-[var(--background)]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-200 md:flex md:flex-col",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
          user={user}
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
        />
      </aside>

      {/* Mobile navigation drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0" aria-describedby={undefined}>
          <SheetTitle>Navigation Menu</SheetTitle>
          <SidebarContent
            user={user}
            workspaces={workspaces}
            activeWorkspace={activeWorkspace}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={user}
          activeWorkspace={activeWorkspace}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
