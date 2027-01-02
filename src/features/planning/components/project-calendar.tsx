"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";
import { updateMilestoneStatusAction, type PlanningActionState } from "@/features/planning/actions";
import {
  deleteCalendarEventAction,
  rescheduleCalendarItemAction,
  type CalendarActionState,
} from "@/features/planning/calendar-actions";
import {
  filterCalendarItems,
  formatPeriodLabel,
  formatTimestampInTimezone,
  getItemDateRange,
  getMonthGridDates,
  getTodayInTimezone,
  getWeekDates,
  itemOccursOnDate,
  resolveSafeTimezone,
  shiftAnchorDate,
  type CalendarEventEntry,
  type CalendarFilterState,
  type CalendarItemKind,
  type CalendarMilestoneEntry,
  type CalendarViewMode,
  type UnifiedCalendarItem,
} from "@/features/planning/calendar-utils";
import { CalendarEventDialog } from "@/features/planning/components/calendar-event-dialog";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import type { TaskItem } from "@/features/tasks/queries";
import { isTaskOverdue, TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import {
  canCreateCalendarEvent,
  canEditMilestone,
  canEditTask,
  canManageCalendarEvent,
  canManageTaskPlanning,
} from "@/lib/auth/permissions";
import { TASK_PRIORITIES, TASK_STATUS_LABELS } from "@/lib/constants";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { WorkspaceRole } from "@/types/domain";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

const INITIAL_CAL_STATE: CalendarActionState = { status: "idle" };
const INITIAL_PLAN_STATE: PlanningActionState = { status: "idle" };

interface ProjectCalendarProps {
  workspaceId: string;
  projectId: string;
  projectArchived: boolean;
  currentUserId: string;
  userRole: WorkspaceRole;
  items: UnifiedCalendarItem[];
  members: { userId: string; displayName: string }[];
  initialTimezone?: string;
  initialToday?: string;
}

interface UndoEntry {
  kind: CalendarItemKind;
  itemId: string;
  title: string;
  previousDate: string;
  newDate: string;
}

function getItemPillClasses(item: UnifiedCalendarItem): string {
  if (item.kind === "event") {
    return "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/60 dark:text-sky-200";
  }
  if (item.kind === "milestone") {
    return "border-[var(--primary)]/30 bg-[var(--primary-subtle)] font-medium text-[var(--primary)]";
  }
  if (isTaskOverdue(item.dueDate, item.task.status)) {
    return "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300";
  }
  return "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)]";
}

function getItemTitle(item: UnifiedCalendarItem): string {
  return item.kind === "task" ? item.task.title : item.title;
}

export function ProjectCalendar({
  workspaceId,
  projectId,
  projectArchived,
  currentUserId,
  userRole,
  items,
  members,
  initialTimezone = "UTC",
  initialToday = "2027-01-01",
}: ProjectCalendarProps) {
  const router = useRouter();
  const [timezone, setTimezone] = React.useState(() => resolveSafeTimezone(initialTimezone));
  const [today, setToday] = React.useState(initialToday);
  const [anchorDate, setAnchorDate] = React.useState(initialToday);
  const [view, setView] = React.useState<CalendarViewMode>("month");
  const [filters, setFilters] = React.useState<CalendarFilterState>({
    kind: "all",
    assignee: "all",
    status: "all",
    priority: "all",
  });

  const [createOpen, setCreateOpen] = React.useState(false);
  const [createInitialDate, setCreateInitialDate] = React.useState(initialToday);
  const [editingEvent, setEditingEvent] = React.useState<CalendarEventEntry | null>(null);
  const [selectedItem, setSelectedItem] = React.useState<UnifiedCalendarItem | null>(null);
  const [editingTask, setEditingTask] = React.useState<TaskItem | null>(null);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = React.useState<CalendarEventEntry | null>(
    null,
  );

  const [draggedItem, setDraggedItem] = React.useState<{
    kind: CalendarItemKind;
    id: string;
    title: string;
  } | null>(null);
  const [dragOverDate, setDragOverDate] = React.useState<string | null>(null);
  const [undoEntry, setUndoEntry] = React.useState<UndoEntry | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const [deleteState, deleteAction, deletePending] = React.useActionState(
    deleteCalendarEventAction,
    INITIAL_CAL_STATE,
  );
  const [msToggleState, msToggleAction, msTogglePending] = React.useActionState(
    updateMilestoneStatusAction,
    INITIAL_PLAN_STATE,
  );

  // Align initial timezone with browser timezone on mount if user hasn't explicitly configured one.
  React.useEffect(() => {
    if (initialTimezone !== "UTC") return;
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const safe = resolveSafeTimezone(detected);
      setTimezone(safe);
      const localToday = getTodayInTimezone(safe);
      setToday(localToday);
      setAnchorDate(localToday);
    } catch {
      // Keep UTC default
    }
  }, [initialTimezone]);

  React.useEffect(() => {
    if (deleteState.status === "success") {
      setConfirmDeleteEvent(null);
      setSelectedItem(null);
      router.refresh();
    }
  }, [deleteState.status, router]);

  React.useEffect(() => {
    if (msToggleState.status === "success") {
      setSelectedItem(null);
      router.refresh();
    }
  }, [msToggleState.status, router]);

  const allowCreateEvent = !projectArchived && canCreateCalendarEvent(userRole);
  const filteredItems = React.useMemo(() => filterCalendarItems(items, filters), [filters, items]);
  const periodLabel = React.useMemo(() => formatPeriodLabel(anchorDate, view), [anchorDate, view]);
  const monthCells = React.useMemo(() => getMonthGridDates(anchorDate), [anchorDate]);
  const weekDates = React.useMemo(() => getWeekDates(anchorDate), [anchorDate]);

  const tzOptions = React.useMemo(() => {
    const set = new Set<string>(COMMON_TIMEZONES);
    set.add(timezone);
    return Array.from(set).sort();
  }, [timezone]);

  const canDragItem = (item: UnifiedCalendarItem): boolean => {
    if (projectArchived) return false;
    if (item.kind === "task") return canManageTaskPlanning(userRole);
    if (item.kind === "milestone") return canEditMilestone(userRole);
    return canManageCalendarEvent({
      actorRole: userRole,
      actorUserId: currentUserId,
      eventCreatedBy: item.createdBy,
    });
  };

  const handleDropOnDate = async (
    targetDate: string,
    payload?: { kind: CalendarItemKind; id: string; title: string },
  ) => {
    setDragOverDate(null);
    const active = payload ?? draggedItem;
    setDraggedItem(null);
    if (!active) return;

    setErrorMsg(null);
    const result = await rescheduleCalendarItemAction({
      workspaceId,
      projectId,
      kind: active.kind,
      itemId: active.id,
      targetDate,
    });

    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }

    if (result.previousDate !== targetDate) {
      setUndoEntry({
        kind: active.kind,
        itemId: active.id,
        title: active.title,
        previousDate: result.previousDate,
        newDate: targetDate,
      });
    }
    router.refresh();
  };

  const handleUndo = async () => {
    if (!undoEntry) return;
    const entry = undoEntry;
    setUndoEntry(null);
    setErrorMsg(null);
    const result = await rescheduleCalendarItemAction({
      workspaceId,
      projectId,
      kind: entry.kind,
      itemId: entry.itemId,
      targetDate: entry.previousDate,
    });
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    router.refresh();
  };

  const openCreateOnDate = (dateIso: string) => {
    if (!allowCreateEvent) return;
    setEditingEvent(null);
    setCreateInitialDate(dateIso);
    setCreateOpen(true);
  };

  const renderItemChip = (item: UnifiedCalendarItem) => {
    const title = getItemTitle(item);
    const draggable = canDragItem(item);
    const prefix = item.kind === "milestone" ? "◆ " : item.kind === "event" ? "● " : "";
    const timeBadge =
      item.kind === "event" && !item.isAllDay && item.startAt
        ? `${formatTimestampInTimezone(item.startAt, timezone).time} `
        : "";

    return (
      <button
        key={`${item.kind}-${item.id}`}
        type="button"
        draggable={draggable}
        onDragStart={(e) => {
          if (!draggable) return;
          e.stopPropagation();
          const data = { kind: item.kind, id: item.id, title };
          setDraggedItem(data);
          e.dataTransfer.setData("application/json", JSON.stringify(data));
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          setDraggedItem(null);
          setDragOverDate(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedItem(item);
        }}
        title={title}
        className={`w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] transition-opacity hover:opacity-85 ${getItemPillClasses(item)}`}
      >
        {prefix}
        {timeBadge}
        {title}
      </button>
    );
  };

  const parseDropPayload = (
    e: React.DragEvent,
  ): { kind: CalendarItemKind; id: string; title: string } | undefined => {
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as { kind?: unknown; id?: unknown; title?: unknown };
      if (
        (parsed.kind === "task" || parsed.kind === "milestone" || parsed.kind === "event") &&
        typeof parsed.id === "string" &&
        typeof parsed.title === "string"
      ) {
        return { kind: parsed.kind, id: parsed.id, title: parsed.title };
      }
    } catch {
      return undefined;
    }
    return undefined;
  };

  const agendaItems = React.useMemo(() => {
    const monthPrefix = anchorDate.slice(0, 7);
    return filteredItems
      .map((item) => ({ item, range: getItemDateRange(item, timezone) }))
      .filter(
        ({ range }) =>
          range.startDate.startsWith(monthPrefix) || range.endDate.startsWith(monthPrefix),
      )
      .sort((a, b) => a.range.startDate.localeCompare(b.range.startDate));
  }, [anchorDate, filteredItems, timezone]);

  const dayItems = React.useMemo(
    () => filteredItems.filter((item) => itemOccursOnDate(item, anchorDate, timezone)),
    [anchorDate, filteredItems, timezone],
  );

  return (
    <div className="flex flex-col gap-4">
      {errorMsg ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      {undoEntry ? (
        <Alert variant="success" role="status" className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Moved <strong>{undoEntry.title}</strong> to{" "}
            <span className="font-mono">{undoEntry.newDate}</span>.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => void handleUndo()}>
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            Undo
          </Button>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Previous period"
                onClick={() => setAnchorDate((d) => shiftAnchorDate(d, view, -1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAnchorDate(today)}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Next period"
                onClick={() => setAnchorDate((d) => shiftAnchorDate(d, view, 1))}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <CardTitle className="pl-1 text-base">{periodLabel}</CardTitle>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Display timezone"
                value={timezone}
                onChange={(e) => {
                  const safe = resolveSafeTimezone(e.target.value);
                  setTimezone(safe);
                  setToday(getTodayInTimezone(safe));
                }}
                className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
              >
                {tzOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>

              <div
                role="tablist"
                aria-label="Calendar view"
                className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-0.5"
              >
                {(["month", "week", "day", "agenda"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={view === mode}
                    onClick={() => setView(mode)}
                    className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      view === mode
                        ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {allowCreateEvent ? (
                <Button type="button" size="sm" onClick={() => openCreateOnDate(anchorDate)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add event
                </Button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-4">
            <select
              aria-label="Filter by item type"
              value={filters.kind}
              onChange={(e) =>
                setFilters((f) => ({ ...f, kind: e.target.value as CalendarFilterState["kind"] }))
              }
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
            >
              <option value="all">All items</option>
              <option value="task">Tasks</option>
              <option value="milestone">Milestones</option>
              <option value="event">Events</option>
            </select>

            <select
              aria-label="Filter by assignee"
              value={filters.assignee}
              onChange={(e) => setFilters((f) => ({ ...f, assignee: e.target.value }))}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
            >
              <option value="all">All assignees</option>
              <option value="unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  status: e.target.value as CalendarFilterState["status"],
                }))
              }
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
            >
              <option value="all">All statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
              <option value="open">Milestone Open</option>
              <option value="completed">Milestone Completed</option>
            </select>

            <select
              aria-label="Filter by priority"
              value={filters.priority}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  priority: e.target.value as CalendarFilterState["priority"],
                }))
              }
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
            >
              <option value="all">All priorities</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent>
          {/* MONTH VIEW */}
          {view === "month" ? (
            <div className="overflow-x-auto">
              <div className="grid min-w-[680px] grid-cols-7 gap-px rounded-md border border-[var(--border)] bg-[var(--border)]">
                {WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className="bg-[var(--surface-muted)] px-2 py-1.5 text-center text-xs font-medium text-[var(--muted-foreground)]"
                  >
                    {wd}
                  </div>
                ))}
                {monthCells.map((dateStr, idx) => {
                  if (!dateStr) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[6.5rem] bg-[var(--surface-muted)]/40"
                      />
                    );
                  }
                  const cellItems = filteredItems.filter((item) =>
                    itemOccursOnDate(item, dateStr, timezone),
                  );
                  const isToday = dateStr === today;
                  const isDragOver = dragOverDate === dateStr;
                  const dayNum = Number.parseInt(dateStr.slice(-2), 10);
                  return (
                    <div
                      key={dateStr}
                      onClick={() => openCreateOnDate(dateStr)}
                      onDragOver={(e) => {
                        if (projectArchived || !draggedItem) return;
                        e.preventDefault();
                        setDragOverDate(dateStr);
                      }}
                      onDragLeave={() => {
                        if (dragOverDate === dateStr) setDragOverDate(null);
                      }}
                      onDrop={(e) => {
                        if (projectArchived || !draggedItem) return;
                        e.preventDefault();
                        void handleDropOnDate(dateStr, parseDropPayload(e));
                      }}
                      className={`group flex min-h-[6.5rem] flex-col gap-1 p-1.5 transition-colors ${
                        isDragOver ? "bg-[var(--primary-subtle)]" : "bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-medium ${
                            isToday
                              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                              : "text-[var(--muted-foreground)]"
                          }`}
                        >
                          {dayNum}
                        </span>
                        {allowCreateEvent ? (
                          <button
                            type="button"
                            aria-label={`Add event on ${dateStr}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openCreateOnDate(dateStr);
                            }}
                            className="inline-flex h-4 w-4 items-center justify-center rounded text-[var(--muted-foreground)] opacity-0 transition-opacity hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] group-hover:opacity-100"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                      {cellItems.slice(0, 3).map(renderItemChip)}
                      {cellItems.length > 3 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAnchorDate(dateStr);
                            setView("day");
                          }}
                          className="text-left text-[10px] font-medium text-[var(--primary)] hover:underline"
                        >
                          +{cellItems.length - 3} more
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* WEEK VIEW */}
          {view === "week" ? (
            <div className="overflow-x-auto">
              <div className="grid min-w-[680px] grid-cols-7 gap-2">
                {weekDates.map((dateStr) => {
                  const cellItems = filteredItems.filter((item) =>
                    itemOccursOnDate(item, dateStr, timezone),
                  );
                  const isToday = dateStr === today;
                  const isDragOver = dragOverDate === dateStr;
                  return (
                    <div
                      key={dateStr}
                      onClick={() => openCreateOnDate(dateStr)}
                      onDragOver={(e) => {
                        if (projectArchived || !draggedItem) return;
                        e.preventDefault();
                        setDragOverDate(dateStr);
                      }}
                      onDragLeave={() => {
                        if (dragOverDate === dateStr) setDragOverDate(null);
                      }}
                      onDrop={(e) => {
                        if (projectArchived || !draggedItem) return;
                        e.preventDefault();
                        void handleDropOnDate(dateStr, parseDropPayload(e));
                      }}
                      className={`group flex min-h-[14rem] flex-col gap-1.5 rounded-md border p-2 ${
                        isDragOver
                          ? "border-[var(--primary)] bg-[var(--primary-subtle)]/40"
                          : "border-[var(--border)] bg-[var(--surface)]"
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--border)] pb-1">
                        <span className="text-xs font-medium text-[var(--muted-foreground)]">
                          {new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
                            weekday: "short",
                            timeZone: "UTC",
                          })}
                        </span>
                        <div className="flex items-center gap-1">
                          {allowCreateEvent ? (
                            <button
                              type="button"
                              aria-label={`Add event on ${dateStr}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openCreateOnDate(dateStr);
                              }}
                              className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--muted-foreground)] opacity-0 transition-opacity hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] group-hover:opacity-100"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          ) : null}
                          <span
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                              isToday
                                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                                : "text-[var(--foreground)]"
                            }`}
                          >
                            {Number.parseInt(dateStr.slice(-2), 10)}
                          </span>
                        </div>
                      </div>
                      {cellItems.length === 0 ? (
                        <span className="text-[11px] text-[var(--muted-foreground)]">—</span>
                      ) : (
                        cellItems.map(renderItemChip)
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* DAY VIEW */}
          {view === "day" ? (
            <div className="flex flex-col gap-2">
              {dayItems.length === 0 ? (
                <p className="rounded-md border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                  No tasks, milestones, or events scheduled for {anchorDate}.
                </p>
              ) : (
                dayItems.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left text-sm ${getItemPillClasses(item)}`}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold">{getItemTitle(item)}</span>
                      <span className="text-xs opacity-80">
                        {item.kind === "event" && !item.isAllDay && item.startAt && item.endAt
                          ? `${formatTimestampInTimezone(item.startAt, timezone).label} – ${formatTimestampInTimezone(item.endAt, timezone).time} (${timezone})`
                          : item.kind === "event"
                            ? "All day event"
                            : item.kind === "milestone"
                              ? "Milestone"
                              : `${TASK_STATUS_LABELS[item.task.status]} · ${TASK_PRIORITY_LABELS[item.task.priority]}`}
                      </span>
                    </div>
                    <Badge variant="outline" className="capitalize">
                      {item.kind}
                    </Badge>
                  </button>
                ))
              )}
            </div>
          ) : null}

          {/* AGENDA VIEW */}
          {view === "agenda" ? (
            agendaItems.length === 0 ? (
              <p className="rounded-md border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                No scheduled items in {periodLabel}.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {agendaItems.map(({ item, range }) => (
                  <li key={`${item.kind}-${item.id}`} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="flex w-full flex-wrap items-center justify-between gap-2 text-left text-sm hover:text-[var(--primary)]"
                    >
                      <div className="flex items-center gap-2">
                        {item.kind === "milestone" ? (
                          <Flag className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                        ) : (
                          <CalendarDays
                            className="h-4 w-4 text-[var(--muted-foreground)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-medium text-[var(--foreground)]">
                          {getItemTitle(item)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize">
                          {item.kind}
                        </Badge>
                        <span className="font-mono text-xs text-[var(--muted-foreground)]">
                          {range.startDate === range.endDate
                            ? range.startDate
                            : `${range.startDate} → ${range.endDate}`}
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </CardContent>
      </Card>

      {/* Item Details Dialog */}
      <Dialog
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      >
        <DialogContent className="max-w-md">
          {selectedItem?.kind === "event" ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">Event</Badge>
                </div>
                <DialogTitle>{selectedItem.title}</DialogTitle>
                <DialogDescription>
                  {selectedItem.isAllDay
                    ? `${selectedItem.startDate}${
                        selectedItem.endDate !== selectedItem.startDate
                          ? ` → ${selectedItem.endDate}`
                          : ""
                      } (All day)`
                    : selectedItem.startAt && selectedItem.endAt
                      ? `${formatTimestampInTimezone(selectedItem.startAt, timezone).label} → ${formatTimestampInTimezone(selectedItem.endAt, timezone).label} (${timezone})`
                      : `${selectedItem.startDate} → ${selectedItem.endDate}`}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-3 text-sm text-[var(--foreground)]">
                {selectedItem.description ? <p>{selectedItem.description}</p> : null}
                {selectedItem.location ? (
                  <p className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {selectedItem.location}
                  </p>
                ) : null}
                {selectedItem.participants.length > 0 ? (
                  <p className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {selectedItem.participants.map((p) => p.displayName).join(", ")}
                  </p>
                ) : null}
                <p className="text-xs text-[var(--muted-foreground)]">
                  Created by {selectedItem.creatorName}
                </p>
              </div>
              <DialogFooter>
                {!projectArchived &&
                canManageCalendarEvent({
                  actorRole: userRole,
                  actorUserId: currentUserId,
                  eventCreatedBy: selectedItem.createdBy,
                }) ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingEvent(selectedItem);
                        setSelectedItem(null);
                        setCreateOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmDeleteEvent(selectedItem)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </>
                ) : null}
              </DialogFooter>
            </>
          ) : null}

          {selectedItem?.kind === "task" ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Task</Badge>
                  <Badge variant="secondary">{TASK_STATUS_LABELS[selectedItem.task.status]}</Badge>
                </div>
                <DialogTitle>{selectedItem.task.title}</DialogTitle>
                <DialogDescription>
                  {selectedItem.startDate ? `${selectedItem.startDate} → ` : "Due "}
                  {selectedItem.dueDate} · {TASK_PRIORITY_LABELS[selectedItem.task.priority]} ·{" "}
                  {selectedItem.task.assigneeName ?? "Unassigned"}
                </DialogDescription>
              </DialogHeader>
              {selectedItem.task.description ? (
                <p className="text-sm text-[var(--foreground)]">{selectedItem.task.description}</p>
              ) : null}
              <DialogFooter>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/workspaces/${workspaceId}/projects/${projectId}`}>
                    View in project
                  </Link>
                </Button>
                {canEditTask(userRole) && !projectArchived ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEditingTask(selectedItem.task);
                      setSelectedItem(null);
                    }}
                  >
                    Edit task
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : null}

          {selectedItem?.kind === "milestone" ? (
            <MilestoneDetailBody
              workspaceId={workspaceId}
              milestone={selectedItem}
              canEdit={!projectArchived && canEditMilestone(userRole)}
              toggleAction={msToggleAction}
              togglePending={msTogglePending}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Event Create/Edit Dialog */}
      <CalendarEventDialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setEditingEvent(null);
        }}
        workspaceId={workspaceId}
        projectId={projectId}
        members={members}
        defaultTimezone={timezone}
        initialDate={createInitialDate}
        event={editingEvent}
      />

      {/* Delete Event Confirm Dialog */}
      <Dialog
        open={Boolean(confirmDeleteEvent)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteEvent(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete event?</DialogTitle>
            <DialogDescription>
              Permanently remove <strong>{confirmDeleteEvent?.title}</strong> from this project
              calendar.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmDeleteEvent(null)}>
              Cancel
            </Button>
            {confirmDeleteEvent ? (
              <form action={deleteAction}>
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="eventId" value={confirmDeleteEvent.id} />
                <Button type="submit" variant="destructive" disabled={deletePending}>
                  Delete event
                </Button>
              </form>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reuses existing TaskDetailSheet (zero duplicated task-edit logic) */}
      <TaskDetailSheet
        key={editingTask?.id ?? "none"}
        task={editingTask}
        open={Boolean(editingTask)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingTask(null);
            router.refresh();
          }
        }}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        userRole={userRole}
        members={members}
      />
    </div>
  );
}

function MilestoneDetailBody({
  workspaceId,
  milestone,
  canEdit,
  toggleAction,
  togglePending,
}: {
  workspaceId: string;
  milestone: CalendarMilestoneEntry;
  canEdit: boolean;
  toggleAction: (formData: FormData) => void;
  togglePending: boolean;
}) {
  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2">
          <Badge variant="default">Milestone</Badge>
          <Badge variant={milestone.status === "completed" ? "secondary" : "outline"}>
            {milestone.status === "completed" ? "Completed" : "Open"}
          </Badge>
        </div>
        <DialogTitle>{milestone.title}</DialogTitle>
        <DialogDescription>Target date: {milestone.dueDate}</DialogDescription>
      </DialogHeader>
      {milestone.description ? (
        <p className="text-sm text-[var(--foreground)]">{milestone.description}</p>
      ) : null}
      <DialogFooter>
        <Button asChild variant="outline" size="sm">
          <Link href={`/workspaces/${workspaceId}/calendar`}>Open milestones</Link>
        </Button>
        {canEdit ? (
          <form action={toggleAction}>
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="milestoneId" value={milestone.id} />
            <input
              type="hidden"
              name="status"
              value={milestone.status === "completed" ? "open" : "completed"}
            />
            <Button type="submit" size="sm" disabled={togglePending}>
              {milestone.status === "completed" ? "Reopen" : "Mark complete"}
            </Button>
          </form>
        ) : null}
      </DialogFooter>
    </>
  );
}
