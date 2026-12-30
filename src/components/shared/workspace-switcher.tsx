"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { switchWorkspaceAction } from "@/features/workspaces/actions";
import type { WorkspaceSummary } from "@/features/workspaces/queries";
import { cn } from "@/lib/utils";

interface WorkspaceSwitcherProps {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspace,
  collapsed = false,
  onNavigate,
}: WorkspaceSwitcherProps) {
  const [isPending, startTransition] = React.useTransition();

  if (collapsed) {
    return (
      <div className="flex justify-center border-b border-[var(--border)] py-2">
        <Link
          href={activeWorkspace ? `/workspaces/${activeWorkspace.id}/dashboard` : "/workspaces/new"}
          onClick={onNavigate}
          aria-label={activeWorkspace ? `Workspace: ${activeWorkspace.name}` : "Create workspace"}
          title={activeWorkspace ? activeWorkspace.name : "Create workspace"}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)] hover:bg-[var(--border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="border-b border-[var(--border)] p-3">
        <Link
          href="/workspaces/new"
          onClick={onNavigate}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Create workspace
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 border-b border-[var(--border)] p-3">
      <label
        htmlFor="workspace-switcher"
        className="text-[11px] font-medium tracking-wide text-[var(--muted-foreground)] uppercase"
      >
        Workspace
      </label>
      <div className="flex items-center gap-1.5">
        <select
          id="workspace-switcher"
          aria-label="Select active workspace"
          disabled={isPending}
          value={activeWorkspace?.id ?? workspaces[0]?.id ?? ""}
          onChange={(e) => {
            const nextId = e.target.value;
            if (nextId && nextId !== activeWorkspace?.id) {
              startTransition(() => {
                void switchWorkspaceAction(nextId);
              });
            }
          }}
          className={cn(
            "h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm font-medium text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50",
          )}
        >
          {workspaces.map((ws) => (
            <option key={ws.id} value={ws.id}>
              {ws.name}
            </option>
          ))}
        </select>
        <Link
          href="/workspaces/new"
          onClick={onNavigate}
          aria-label="Create new workspace"
          title="Create new workspace"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
