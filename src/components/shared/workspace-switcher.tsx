"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, ChevronsUpDown, Plus } from "lucide-react";
import { switchWorkspaceAction } from "@/features/workspaces/actions";
import type { WorkspaceSummary } from "@/features/workspaces/queries";
import { getInitialsFromName } from "@/components/shared/task-indicators";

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
  const currentWs = activeWorkspace ?? workspaces[0] ?? null;

  if (collapsed) {
    return (
      <div className="flex justify-center border-b border-[var(--border)] py-2.5">
        <Link
          href={currentWs ? `/workspaces/${currentWs.id}/dashboard` : "/workspaces/new"}
          onClick={onNavigate}
          aria-label={currentWs ? `Workspace: ${currentWs.name}` : "Create workspace"}
          title={currentWs ? currentWs.name : "Create workspace"}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--primary)] transition-colors hover:border-[var(--primary-border)] hover:bg-[var(--primary-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          {currentWs ? (
            getInitialsFromName(currentWs.name)
          ) : (
            <Building2 className="h-4 w-4" aria-hidden="true" />
          )}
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
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--primary-subtle)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Create workspace
        </Link>
      </div>
    );
  }

  return (
    <div className="border-b border-[var(--border)] p-2.5">
      <div className="flex items-center gap-1.5">
        <div className="relative flex min-w-0 flex-1 items-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] transition-colors hover:border-[var(--border-strong)] focus-within:border-[var(--ring)] focus-within:ring-2 focus-within:ring-[var(--ring)]/20">
          <span
            aria-hidden="true"
            className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--primary-subtle)] text-[10px] font-bold text-[var(--primary)]"
          >
            {currentWs ? getInitialsFromName(currentWs.name) : "WS"}
          </span>
          <label htmlFor="workspace-switcher" className="sr-only">
            Workspace
          </label>
          <select
            id="workspace-switcher"
            aria-label="Select active workspace"
            disabled={isPending}
            value={currentWs?.id ?? ""}
            onChange={(e) => {
              const nextId = e.target.value;
              if (nextId && nextId !== activeWorkspace?.id) {
                startTransition(() => {
                  void switchWorkspaceAction(nextId);
                });
              }
            }}
            className="h-9 min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent py-1 pr-7 pl-2 text-[13px] font-semibold text-[var(--foreground)] focus:outline-none disabled:opacity-50"
          >
            {workspaces.map((ws) => (
              <option
                key={ws.id}
                value={ws.id}
                className="bg-[var(--surface)] text-[var(--foreground)]"
              >
                {ws.name}
              </option>
            ))}
          </select>
          <ChevronsUpDown
            className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
        </div>
        <Link
          href="/workspaces/new"
          onClick={onNavigate}
          aria-label="Create new workspace"
          title="Create new workspace"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
