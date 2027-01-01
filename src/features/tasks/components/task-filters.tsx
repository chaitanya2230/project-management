"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { KanbanSquare, LayoutList, SlidersHorizontal, X } from "lucide-react";
import type {
  TaskAssigneeOption,
  TaskProjectOption,
} from "@/features/tasks/components/create-task-form";
import type { ParsedTaskFilters } from "@/features/tasks/schemas";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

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
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-[var(--shadow-xs)]">
      <div className="flex flex-wrap items-center gap-2">
        <span
          aria-hidden="true"
          className="hidden h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--muted-foreground)] sm:inline-flex"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </span>

        {!hideProjectFilter && projects.length > 0 ? (
          <Select
            aria-label="Filter by project"
            className="h-8 w-auto min-w-[130px] text-xs"
            value={filters.projectId}
            onChange={(e) => updateParam("project", e.target.value)}
          >
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        ) : null}

        {filters.view === "list" ? (
          <Select
            aria-label="Filter by status"
            className="h-8 w-auto min-w-[116px] text-xs"
            value={filters.status}
            onChange={(e) => updateParam("status", e.target.value)}
          >
            <option value="all">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        ) : null}

        <Select
          aria-label="Filter by priority"
          className="h-8 w-auto min-w-[118px] text-xs"
          value={filters.priority}
          onChange={(e) => updateParam("priority", e.target.value)}
        >
          <option value="all">All priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {TASK_PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by assignee"
          className="h-8 w-auto min-w-[126px] text-xs"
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
        </Select>

        {filters.view === "list" ? (
          <>
            <Select
              aria-label="Filter by due date"
              className="h-8 w-auto min-w-[124px] text-xs"
              value={filters.due}
              onChange={(e) => updateParam("due", e.target.value)}
            >
              <option value="all">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="upcoming">Upcoming</option>
              <option value="none">No due date</option>
            </Select>

            <Select
              aria-label="Sort tasks"
              className="h-8 w-auto min-w-[124px] text-xs"
              value={filters.sort}
              onChange={(e) => updateParam("sort", e.target.value)}
            >
              <option value="created_desc">Newest first</option>
              <option value="due_asc">Due date</option>
              <option value="priority_desc">Priority</option>
              <option value="title_asc">Title (A–Z)</option>
            </Select>
          </>
        ) : null}

        {hasActiveFilter ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="h-8 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>

      {/* View mode segmented control */}
      <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
        <Link
          href={makeViewHref("list")}
          aria-current={filters.view === "list" ? "page" : undefined}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            filters.view === "list"
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-xs)]"
              : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
          List
        </Link>
        <Link
          href={makeViewHref("board")}
          aria-current={filters.view === "board" ? "page" : undefined}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            filters.view === "board"
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-xs)]"
              : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
          Board
        </Link>
      </div>
    </div>
  );
}
