"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import type { TaskAssigneeOption, TaskProjectOption } from "@/features/tasks/components/create-task-form";
import type { ParsedTaskFilters } from "@/features/tasks/schemas";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";

const selectClasses =
  "h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

interface TaskFiltersProps {
  filters: ParsedTaskFilters;
  projects?: TaskProjectOption[];
  members: TaskAssigneeOption[];
  hideProjectFilter?: boolean;
}

export function TaskFilters({
  filters,
  projects = [],
  members,
  hideProjectFilter = false,
}: TaskFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (!value || value === "all") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== "page") {
      next.delete("page");
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const resetFilters = () => {
    const next = new URLSearchParams();
    if (filters.view === "board") next.set("view", "board");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasActiveFilter =
    filters.status !== "all" ||
    filters.priority !== "all" ||
    filters.assignee !== "all" ||
    filters.due !== "all" ||
    (!hideProjectFilter && filters.projectId !== "all");

  const makeViewHref = (view: "list" | "board") => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("view", view);
    next.delete("page");
    return `${pathname}?${next.toString()}`;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        {!hideProjectFilter && projects.length > 0 ? (
          <select
            aria-label="Filter by project"
            className={selectClasses}
            value={filters.projectId}
            onChange={(e) => updateParam("project", e.target.value)}
          >
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        ) : null}

        {filters.view === "list" ? (
          <select
            aria-label="Filter by status"
            className={selectClasses}
            value={filters.status}
            onChange={(e) => updateParam("status", e.target.value)}
          >
            <option value="all">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        ) : null}

        <select
          aria-label="Filter by priority"
          className={selectClasses}
          value={filters.priority}
          onChange={(e) => updateParam("priority", e.target.value)}
        >
          <option value="all">All priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {TASK_PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assignee"
          className={selectClasses}
          value={filters.assignee}
          onChange={(e) => updateParam("assignee", e.target.value)}
        >
          <option value="all">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </select>

        {filters.view === "list" ? (
          <>
            <select
              aria-label="Filter by due date"
              className={selectClasses}
              value={filters.due}
              onChange={(e) => updateParam("due", e.target.value)}
            >
              <option value="all">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="upcoming">Upcoming</option>
              <option value="none">No due date</option>
            </select>

            <select
              aria-label="Sort tasks"
              className={selectClasses}
              value={filters.sort}
              onChange={(e) => updateParam("sort", e.target.value)}
            >
              <option value="created_desc">Newest first</option>
              <option value="due_asc">Due date</option>
              <option value="priority_desc">Priority</option>
              <option value="title_asc">Title (A–Z)</option>
            </select>
          </>
        ) : null}

        {hasActiveFilter ? (
          <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
        <Button asChild variant={filters.view === "list" ? "secondary" : "ghost"} size="sm">
          <Link href={makeViewHref("list")}>List</Link>
        </Button>
        <Button asChild variant={filters.view === "board" ? "secondary" : "ghost"} size="sm">
          <Link href={makeViewHref("board")}>Board</Link>
        </Button>
      </div>
    </div>
  );
}
