import {
  templatePayloadSchema,
  type TemplateAssignmentMode,
  type TemplateDateMode,
  type TemplateDependency,
  type TemplateMilestone,
  type TemplatePayload,
  type TemplateTask,
  type TemplateTaskList,
} from "@/features/templates/schemas";

const DAY_MS = 24 * 60 * 60 * 1000;

export const EMPTY_TEMPLATE_PAYLOAD: TemplatePayload = {
  version: 1,
  projectDescription: null,
  enabledModules: {
    tasks: true,
    kanban: true,
    calendar: true,
    discussions: true,
  },
  taskLists: [],
  tasks: [],
  milestones: [],
  dependencies: [],
};

/**
 * Parses YYYY-MM-DD strictly as UTC midnight to prevent timezone off-by-one errors.
 */
export function parseIsoDateUtc(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatIsoDateUtc(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isWeekendIso(isoDate: string): boolean {
  const date = parseIsoDateUtc(isoDate);
  if (!date) return false;
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const date = parseIsoDateUtc(isoDate);
  if (!date) return isoDate;
  return formatIsoDateUtc(new Date(date.getTime() + deltaDays * DAY_MS));
}

export function calendarDaysBetween(startIso: string, endIso: string): number {
  const start = parseIsoDateUtc(startIso);
  const end = parseIsoDateUtc(endIso);
  if (!start || !end) return 0;
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

export function snapToNextBusinessDay(isoDate: string): string {
  const date = parseIsoDateUtc(isoDate);
  if (!date) return isoDate;
  const dow = date.getUTCDay();
  if (dow === 6) return formatIsoDateUtc(new Date(date.getTime() + 2 * DAY_MS));
  if (dow === 0) return formatIsoDateUtc(new Date(date.getTime() + DAY_MS));
  return isoDate;
}

/**
 * Counts signed business-day steps (Mon–Fri) from startIso to endIso.
 */
export function businessDaysBetween(startIso: string, endIso: string): number {
  const start = parseIsoDateUtc(startIso);
  const end = parseIsoDateUtc(endIso);
  if (!start || !end || start.getTime() === end.getTime()) return 0;

  const forward = end.getTime() > start.getTime();
  const step = forward ? DAY_MS : -DAY_MS;
  let cursor = start.getTime();
  const target = end.getTime();
  let count = 0;

  // Safety guard for extreme date ranges (200 years)
  let guard = 0;
  while (cursor !== target && guard < 73000) {
    cursor += step;
    const dow = new Date(cursor).getUTCDay();
    if (dow !== 0 && dow !== 6) {
      count += forward ? 1 : -1;
    }
    guard += 1;
  }
  return count;
}

export function addBusinessDaysIso(isoDate: string, businessDays: number): string {
  const base = snapToNextBusinessDay(isoDate);
  if (businessDays === 0) return base;

  const parsed = parseIsoDateUtc(base);
  if (!parsed) return isoDate;

  const forward = businessDays > 0;
  const step = forward ? DAY_MS : -DAY_MS;
  let remaining = Math.abs(businessDays);
  let cursor = parsed.getTime();

  let guard = 0;
  while (remaining > 0 && guard < 73000) {
    cursor += step;
    const dow = new Date(cursor).getUTCDay();
    if (dow !== 0 && dow !== 6) {
      remaining -= 1;
    }
    guard += 1;
  }
  return formatIsoDateUtc(new Date(cursor));
}

export interface TemplateStats {
  phaseCount: number;
  taskListCount: number;
  taskCount: number;
  subtaskCount: number;
  milestoneCount: number;
  dependencyCount: number;
  datedItemCount: number;
  earliestDate: string | null;
  latestDate: string | null;
  maxOffsetDays: number | null;
}

export function getTemplateStats(payload: TemplatePayload): TemplateStats {
  const dates: string[] = [];
  let subtaskCount = 0;
  let maxOffsetDays: number | null = null;
  let offsetDatedCount = 0;

  for (const t of payload.tasks) {
    if (t.parentKey) subtaskCount += 1;
    if (t.startDate) dates.push(t.startDate);
    if (t.dueDate) dates.push(t.dueDate);
    if (t.startOffsetDays != null) {
      offsetDatedCount += 1;
      maxOffsetDays =
        maxOffsetDays === null ? t.startOffsetDays : Math.max(maxOffsetDays, t.startOffsetDays);
    }
    if (t.dueOffsetDays != null) {
      offsetDatedCount += 1;
      maxOffsetDays =
        maxOffsetDays === null ? t.dueOffsetDays : Math.max(maxOffsetDays, t.dueOffsetDays);
    }
  }
  for (const m of payload.milestones) {
    if (m.dueDate) dates.push(m.dueDate);
    if (m.dueOffsetDays != null) {
      offsetDatedCount += 1;
      maxOffsetDays =
        maxOffsetDays === null ? m.dueOffsetDays : Math.max(maxOffsetDays, m.dueOffsetDays);
    }
  }

  dates.sort();
  return {
    phaseCount: payload.phases?.length ?? payload.taskLists.length,
    taskListCount: payload.taskLists.length,
    taskCount: payload.tasks.length,
    subtaskCount,
    milestoneCount: payload.milestones.length,
    dependencyCount: payload.dependencies.length,
    datedItemCount: dates.length > 0 ? dates.length : offsetDatedCount,
    earliestDate: dates[0] ?? null,
    latestDate: dates[dates.length - 1] ?? null,
    maxOffsetDays,
  };
}

/**
 * Normalizes either a v1 template_payload object or a legacy Migration 8 task_definitions array.
 */
export function normalizeTemplatePayload(
  templatePayload: unknown,
  legacyTaskDefinitions?: unknown,
): TemplatePayload {
  const parsed = templatePayloadSchema.safeParse(templatePayload);
  if (parsed.success) {
    const hasItems =
      parsed.data.taskLists.length > 0 ||
      parsed.data.tasks.length > 0 ||
      parsed.data.milestones.length > 0;
    if (hasItems || !Array.isArray(legacyTaskDefinitions) || legacyTaskDefinitions.length === 0) {
      return parsed.data;
    }
  }

  if (Array.isArray(legacyTaskDefinitions)) {
    const legacyTasks: TemplateTask[] = [];
    legacyTaskDefinitions.forEach((raw, idx) => {
      if (!raw || typeof raw !== "object") return;
      const item = raw as Record<string, unknown>;
      const title = typeof item.title === "string" ? item.title.trim() : "";
      if (!title) return;
      const priority =
        item.priority === "low" ||
        item.priority === "medium" ||
        item.priority === "high" ||
        item.priority === "urgent"
          ? item.priority
          : "medium";
      const status =
        item.status === "todo" || item.status === "in_progress" || item.status === "done"
          ? item.status
          : "todo";
      legacyTasks.push({
        key: `task_${idx + 1}`,
        listKey: null,
        milestoneKey: null,
        parentKey: null,
        title: title.slice(0, 200),
        description:
          typeof item.description === "string" && item.description.trim()
            ? item.description.trim().slice(0, 5000)
            : null,
        status,
        priority,
        position: (idx + 1) * 1000,
        startDate: null,
        dueDate: null,
        assigneeId: null,
      });
    });

    return {
      ...EMPTY_TEMPLATE_PAYLOAD,
      tasks: legacyTasks,
    };
  }

  return EMPTY_TEMPLATE_PAYLOAD;
}

export interface DateShiftOptions {
  mode: TemplateDateMode;
  newStartDate?: string | null;
  skipWeekends?: boolean;
  clearModeMilestoneDate?: string | null;
}

/**
 * Pure date transformation for project creation from a template.
 * - "keep": leaves all dates untouched (never invents dates for undated items).
 * - "clear": sets task dates to null; milestones require a due_date in PostgreSQL, so they are
 *   kept only if an explicit fallback date is supplied by the user.
 * - "shift": anchors on the earliest dated item across included tasks/milestones and preserves
 *   relative intervals and task durations (optionally skipping weekends).
 */
export function applyDateHandlingToStructure(
  tasks: TemplateTask[],
  milestones: TemplateMilestone[],
  options: DateShiftOptions,
): { tasks: TemplateTask[]; milestones: TemplateMilestone[] } {
  if (options.mode === "keep") {
    return {
      tasks: tasks.map((t) => ({ ...t })),
      milestones: milestones.map((m) => ({ ...m })),
    };
  }

  if (options.mode === "clear") {
    const fallback = options.clearModeMilestoneDate?.trim() || null;
    return {
      tasks: tasks.map((t) => ({ ...t, startDate: null, dueDate: null })),
      milestones: fallback ? milestones.map((m) => ({ ...m, dueDate: fallback })) : [],
    };
  }

  const newStart = options.newStartDate?.trim() || "";
  if (!parseIsoDateUtc(newStart)) {
    return {
      tasks: tasks.map((t) => ({ ...t })),
      milestones: milestones.map((m) => ({ ...m })),
    };
  }

  const skipWeekends = Boolean(options.skipWeekends);
  const hasOffsets =
    tasks.some((t) => t.startOffsetDays != null || t.dueOffsetDays != null) ||
    milestones.some((m) => m.dueOffsetDays != null);

  const allDates: string[] = [];
  for (const t of tasks) {
    if (t.startDate) allDates.push(t.startDate);
    if (t.dueDate) allDates.push(t.dueDate);
  }
  for (const m of milestones) {
    if (m.dueDate) allDates.push(m.dueDate);
  }

  if (allDates.length === 0 && !hasOffsets) {
    // Do not invent dates for undated items.
    return {
      tasks: tasks.map((t) => ({ ...t })),
      milestones: milestones.map((m) => ({ ...m })),
    };
  }

  // Relative offset mode (built-in system templates):
  // exact date = projectStart + offsetDays (or Mon-Fri business days when skipWeekends is enabled).
  if (hasOffsets) {
    const effectiveAnchor = skipWeekends ? snapToNextBusinessDay(newStart) : newStart;
    const resolveOffset = (offset: number | null | undefined): string | null => {
      if (offset == null) return null;
      return skipWeekends
        ? addBusinessDaysIso(effectiveAnchor, offset)
        : addDaysIso(effectiveAnchor, offset);
    };

    return {
      tasks: tasks.map((t) => {
        const nextStart =
          t.startOffsetDays != null ? resolveOffset(t.startOffsetDays) : t.startDate;
        let nextDue = t.dueOffsetDays != null ? resolveOffset(t.dueOffsetDays) : t.dueDate;
        if (nextStart && nextDue && nextDue < nextStart) {
          nextDue = nextStart;
        }
        return { ...t, startDate: nextStart, dueDate: nextDue };
      }),
      milestones: milestones.map((m) => ({
        ...m,
        dueDate: m.dueOffsetDays != null ? resolveOffset(m.dueOffsetDays) : m.dueDate,
      })),
    };
  }

  allDates.sort();
  const anchor = allDates[0]!;

  if (!skipWeekends) {
    const offset = calendarDaysBetween(anchor, newStart);
    const shift = (d: string | null): string | null => (d ? addDaysIso(d, offset) : null);
    return {
      tasks: tasks.map((t) => ({
        ...t,
        startDate: shift(t.startDate),
        dueDate: shift(t.dueDate),
      })),
      milestones: milestones.map((m) => ({
        ...m,
        dueDate: shift(m.dueDate),
      })),
    };
  }

  const effectiveAnchor = snapToNextBusinessDay(newStart);
  const shiftBusiness = (original: string | null): string | null => {
    if (!original) return null;
    const businessDelta = businessDaysBetween(anchor, original);
    return addBusinessDaysIso(effectiveAnchor, businessDelta);
  };

  return {
    tasks: tasks.map((t) => {
      const shiftedStart = shiftBusiness(t.startDate);
      let shiftedDue = shiftBusiness(t.dueDate);
      if (shiftedStart && shiftedDue && shiftedDue < shiftedStart) {
        shiftedDue = shiftedStart;
      }
      return { ...t, startDate: shiftedStart, dueDate: shiftedDue };
    }),
    milestones: milestones.map((m) => ({
      ...m,
      dueDate: shiftBusiness(m.dueDate),
    })),
  };
}

/**
 * Filters a template structure by user selection, applies date handling, and sanitizes assignees
 * against verified destination workspace members.
 */
export function buildProjectStructureFromTemplate(params: {
  payload: TemplatePayload;
  includedTaskListKeys: string[];
  includedTaskKeys: string[];
  includedMilestoneKeys: string[];
  includeDependencies: boolean;
  dateOptions: DateShiftOptions;
  assignmentMode: TemplateAssignmentMode;
  validMemberIds: ReadonlySet<string>;
}): {
  taskLists: TemplateTaskList[];
  tasks: TemplateTask[];
  milestones: TemplateMilestone[];
  dependencies: TemplateDependency[];
} {
  const listKeySet = new Set(params.includedTaskListKeys);
  const taskKeySet = new Set(params.includedTaskKeys);
  const milestoneKeySet = new Set(params.includedMilestoneKeys);

  const selectedLists = params.payload.taskLists.filter((l) => listKeySet.has(l.key));
  const selectedMilestonesRaw = params.payload.milestones.filter((m) => milestoneKeySet.has(m.key));

  // Filter tasks and ensure parentKey / listKey / milestoneKey only point to included items.
  const selectedTasksRaw = params.payload.tasks
    .filter((t) => taskKeySet.has(t.key))
    .map((t) => ({
      ...t,
      listKey: t.listKey && listKeySet.has(t.listKey) ? t.listKey : null,
      milestoneKey: t.milestoneKey && milestoneKeySet.has(t.milestoneKey) ? t.milestoneKey : null,
      parentKey: t.parentKey && taskKeySet.has(t.parentKey) ? t.parentKey : null,
      assigneeId:
        params.assignmentMode === "preserve" &&
        t.assigneeId &&
        params.validMemberIds.has(t.assigneeId)
          ? t.assigneeId
          : null,
    }));

  const dated = applyDateHandlingToStructure(
    selectedTasksRaw,
    selectedMilestonesRaw,
    params.dateOptions,
  );

  const finalMilestoneKeys = new Set(
    dated.milestones.filter((m) => Boolean(m.dueDate)).map((m) => m.key),
  );
  const finalTasks = dated.tasks.map((t) => ({
    ...t,
    milestoneKey: t.milestoneKey && finalMilestoneKeys.has(t.milestoneKey) ? t.milestoneKey : null,
  }));
  const finalMilestones = dated.milestones.filter((m) => Boolean(m.dueDate));

  const dependencies = params.includeDependencies
    ? params.payload.dependencies.filter(
        (d) =>
          d.predecessorKey !== d.successorKey &&
          taskKeySet.has(d.predecessorKey) &&
          taskKeySet.has(d.successorKey),
      )
    : [];

  return {
    taskLists: selectedLists,
    tasks: finalTasks,
    milestones: finalMilestones,
    dependencies,
  };
}

export function buildTaskDefinitionsMirror(tasks: TemplateTask[]): Array<{
  title: string;
  description: string | null;
  status: string;
  priority: string;
}> {
  return tasks.slice(0, 500).map((t) => ({
    title: t.title,
    description: t.description ?? null,
    status: t.status,
    priority: t.priority,
  }));
}

export function toLegacyKeyPrefix(prefix: string, index: number): string {
  return `${prefix}_${index + 1}`;
}
