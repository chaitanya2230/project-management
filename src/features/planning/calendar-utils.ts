import {
  addDaysIso,
  calendarDaysBetween,
  parseIsoDateUtc,
  formatIsoDateUtc,
} from "@/features/templates/utils";
import type { TaskItem } from "@/features/tasks/queries";
import type { ProjectStatus, TaskPriority, TaskStatus } from "@/types/domain";

export type CalendarViewMode = "month" | "week" | "day" | "agenda";
export type CalendarItemKind = "task" | "milestone" | "event";

export interface CalendarMilestoneEntry {
  id: string;
  kind: "milestone";
  workspaceId: string;
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  title: string;
  description: string | null;
  dueDate: string; // YYYY-MM-DD (date-only)
  status: "open" | "completed";
}

export interface CalendarEventEntry {
  id: string;
  kind: "event";
  workspaceId: string;
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  title: string;
  description: string | null;
  isAllDay: boolean;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startAt: string | null; // ISO UTC timestamptz
  endAt: string | null; // ISO UTC timestamptz
  eventTimezone: string;
  location: string | null;
  createdBy: string | null;
  creatorName: string;
  participantIds: string[];
  participants: { userId: string; displayName: string }[];
}

export interface CalendarTaskEntry {
  id: string;
  kind: "task";
  task: TaskItem;
  startDate: string | null; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
}

export type UnifiedCalendarItem = CalendarTaskEntry | CalendarMilestoneEntry | CalendarEventEntry;

export interface CalendarFilterState {
  kind: "all" | CalendarItemKind;
  assignee: "all" | "unassigned" | string;
  status: "all" | TaskStatus | "open" | "completed";
  priority: "all" | TaskPriority;
}

export function resolveSafeTimezone(tz?: string | null): string {
  const candidate = tz?.trim();
  if (!candidate) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date(0));
    return candidate;
  } catch {
    return "UTC";
  }
}

export function getTodayInTimezone(timeZone: string): string {
  const tz = resolveSafeTimezone(timeZone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2027";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function formatTimestampInTimezone(
  isoUtc: string,
  timeZone: string,
): { date: string; time: string; label: string } {
  const tz = resolveSafeTimezone(timeZone);
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) {
    return { date: isoUtc.slice(0, 10), time: "00:00", label: isoUtc };
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const year = parts.find((p) => p.type === "year")?.value ?? "2027";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const rawHour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const hour = rawHour === "24" ? "00" : rawHour;
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";

  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);

  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}`,
    label,
  };
}

/**
 * Computes timezone offset in milliseconds (wall-clock UTC-equivalent minus real UTC ms)
 * at a given UTC instant, accurately handling DST transitions.
 */
function getTzOffsetMs(utcMs: number, timeZone: string): number {
  const tz = resolveSafeTimezone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(utcMs));

  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  const hour = get("hour") === 24 ? 0 : get("hour");
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    hour,
    get("minute"),
    get("second"),
  );
  return asUtc - utcMs;
}

/**
 * Converts a wall-clock date + time (YYYY-MM-DD, HH:MM) in an IANA timezone to UTC ISO string.
 * Two-pass offset refinement handles DST transitions accurately.
 */
export function zonedDateTimeToUtcIso(
  dateIso: string,
  timeHHMM: string,
  timeZone: string,
): string | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeHHMM.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour > 23 || minute > 59) return null;

  const guessUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset1 = getTzOffsetMs(guessUtc, timeZone);
  const pass1 = guessUtc - offset1;
  const offset2 = getTzOffsetMs(pass1, timeZone);
  const finalMs = guessUtc - offset2;
  return new Date(finalMs).toISOString();
}

export function getMonthGridDates(anchorIso: string): (string | null)[] {
  const parsed = parseIsoDateUtc(anchorIso);
  if (!parsed) return [];
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, month, 1));
  const startWeekday = firstDay.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [];

  for (let i = 0; i < startWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(formatIsoDateUtc(new Date(Date.UTC(year, month, d))));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function getWeekDates(anchorIso: string): string[] {
  const parsed = parseIsoDateUtc(anchorIso);
  if (!parsed) return [];
  const startOffset = -parsed.getUTCDay();
  const sunday = addDaysIso(anchorIso, startOffset);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(sunday, i));
}

export function shiftAnchorDate(anchorIso: string, view: CalendarViewMode, delta: number): string {
  const parsed = parseIsoDateUtc(anchorIso);
  if (!parsed) return anchorIso;

  if (view === "day") {
    return addDaysIso(anchorIso, delta);
  }
  if (view === "week") {
    return addDaysIso(anchorIso, delta * 7);
  }
  // Month / Agenda shift by calendar months safely without day overflow (e.g., Jan 31 -> Feb 1)
  const target = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth() + delta, 1));
  return formatIsoDateUtc(target);
}

export function formatPeriodLabel(anchorIso: string, view: CalendarViewMode): string {
  const parsed = parseIsoDateUtc(anchorIso);
  if (!parsed) return anchorIso;

  if (view === "day") {
    return parsed.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  if (view === "week") {
    const week = getWeekDates(anchorIso);
    const start = parseIsoDateUtc(week[0] ?? anchorIso)!;
    const end = parseIsoDateUtc(week[6] ?? anchorIso)!;
    const startLabel = start.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const endLabel = end.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${startLabel} – ${endLabel}`;
  }

  return parsed.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getItemDateRange(
  item: UnifiedCalendarItem,
  displayTimezone: string,
): { startDate: string; endDate: string } {
  if (item.kind === "milestone") {
    return { startDate: item.dueDate, endDate: item.dueDate };
  }
  if (item.kind === "task") {
    return {
      startDate: item.startDate ?? item.dueDate,
      endDate: item.dueDate,
    };
  }
  if (!item.isAllDay && item.startAt && item.endAt) {
    return {
      startDate: formatTimestampInTimezone(item.startAt, displayTimezone).date,
      endDate: formatTimestampInTimezone(item.endAt, displayTimezone).date,
    };
  }
  return { startDate: item.startDate, endDate: item.endDate };
}

export function itemOccursOnDate(
  item: UnifiedCalendarItem,
  dateIso: string,
  displayTimezone: string,
): boolean {
  const { startDate, endDate } = getItemDateRange(item, displayTimezone);
  return dateIso >= startDate && dateIso <= endDate;
}

export function filterCalendarItems(
  items: UnifiedCalendarItem[],
  filters: CalendarFilterState,
): UnifiedCalendarItem[] {
  return items.filter((item) => {
    if (filters.kind !== "all" && item.kind !== filters.kind) return false;

    if (filters.assignee !== "all") {
      if (item.kind !== "task") return false;
      if (filters.assignee === "unassigned" && item.task.assigneeId !== null) return false;
      if (filters.assignee !== "unassigned" && item.task.assigneeId !== filters.assignee) {
        return false;
      }
    }

    if (filters.status !== "all") {
      if (item.kind === "event") return false;
      if (item.kind === "task" && item.task.status !== filters.status) return false;
      if (item.kind === "milestone" && item.status !== filters.status) return false;
    }

    if (filters.priority !== "all") {
      if (item.kind !== "task") return false;
      if (item.task.priority !== filters.priority) return false;
    }

    return true;
  });
}

export function computeShiftedEventDates(params: {
  oldStartDate: string;
  oldEndDate: string;
  targetStartDate: string;
}): { startDate: string; endDate: string; deltaDays: number } {
  const deltaDays = calendarDaysBetween(params.oldStartDate, params.targetStartDate);
  return {
    startDate: params.targetStartDate,
    endDate: addDaysIso(params.oldEndDate, deltaDays),
    deltaDays,
  };
}
