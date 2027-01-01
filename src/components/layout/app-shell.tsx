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
      {/* Desktop sticky sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-200 ease-out md:flex md:flex-col",
          collapsed ? "w-[68px]" : "w-[244px]",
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
        <SheetContent side="left" className="w-[268px] p-0" aria-describedby={undefined}>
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
        <main className="tb-animate-in flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
