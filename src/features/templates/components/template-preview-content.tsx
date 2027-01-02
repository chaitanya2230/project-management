import {
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flag,
  GitBranch,
  Layers,
  ListChecks,
  Sparkles,
  Target,
  Users,
  Workflow,
} from "lucide-react";
import type { ProjectTemplateItem } from "@/features/templates/queries";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { TASK_STATUS_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";

interface TemplatePreviewContentProps {
  template: ProjectTemplateItem;
}

function formatScheduleLabel(item: {
  startDate?: string | null;
  dueDate?: string | null;
  startOffsetDays?: number | null;
  dueOffsetDays?: number | null;
}): string | null {
  if (item.startDate || item.dueDate) {
    return `${item.startDate ?? "—"} → ${item.dueDate ?? "—"}`;
  }
  if (item.startOffsetDays != null || item.dueOffsetDays != null) {
    const start = item.startOffsetDays ?? item.dueOffsetDays ?? 0;
    const due = item.dueOffsetDays ?? item.startOffsetDays ?? 0;
    return start === due ? `Day ${start + 1}` : `Day ${start + 1} → Day ${due + 1}`;
  }
  return null;
}

export function TemplatePreviewContent({ template }: TemplatePreviewContentProps) {
  const { payload, stats } = template;
  const tasksByKey = new Map(payload.tasks.map((t) => [t.key, t]));
  const listsByKey = new Map(payload.taskLists.map((l) => [l.key, l]));
  const milestonesByKey = new Map(payload.milestones.map((m) => [m.key, m]));
  const subtasksByParent = new Map<string, typeof payload.tasks>();

  for (const task of payload.tasks) {
    if (!task.parentKey) continue;
    const list = subtasksByParent.get(task.parentKey) ?? [];
    list.push(task);
    subtasksByParent.set(task.parentKey, list);
  }

  const rootTasksByList = new Map<string, typeof payload.tasks>();
  const ungroupedRootTasks: typeof payload.tasks = [];

  for (const task of payload.tasks) {
    if (task.parentKey) continue;
    if (task.listKey && listsByKey.has(task.listKey)) {
      const list = rootTasksByList.get(task.listKey) ?? [];
      list.push(task);
      rootTasksByList.set(task.listKey, list);
    } else {
      ungroupedRootTasks.push(task);
    }
  }

  const enabledModulesList = Object.entries(payload.enabledModules)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key);

  const phases = payload.phases ?? [];
  const durationLabel = template.estimatedDuration ?? payload.estimatedDuration ?? null;

  const renderTaskTree = (task: (typeof payload.tasks)[number], depth = 0) => {
    const children = subtasksByParent.get(task.key) ?? [];
    const schedule = formatScheduleLabel(task);
    return (
      <li
        key={task.key}
        className={depth > 0 ? "mt-1.5 ml-5 border-l border-[var(--border)] pl-3" : ""}
      >
        <div className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-[var(--foreground)]">{task.title}</p>
            {task.description ? (
              <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{task.description}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs">
            {!template.isSystem ? (
              <Badge variant="outline">{TASK_STATUS_LABELS[task.status]}</Badge>
            ) : null}
            <Badge variant="secondary">{TASK_PRIORITY_LABELS[task.priority]}</Badge>
            {schedule ? (
              <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                {schedule}
              </span>
            ) : null}
          </div>
        </div>
        {children.length > 0 ? (
          <ul className="mt-1 flex flex-col gap-1">
            {children.map((child) => renderTaskTree(child, depth + 1))}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Overview */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            Phases
          </p>
          <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">{stats.phaseCount}</p>
        </div>
        <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Task lists
          </p>
          <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">
            {stats.taskListCount}
          </p>
        </div>
        <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Tasks
          </p>
          <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">
            {stats.taskCount}
            {stats.subtaskCount > 0 ? (
              <span className="ml-1 text-xs font-normal text-[var(--muted-foreground)]">
                ({stats.subtaskCount} sub)
              </span>
            ) : null}
          </p>
        </div>
        <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Milestones
          </p>
          <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">
            {stats.milestoneCount}
          </p>
        </div>
        <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
          <p className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Dependencies
          </p>
          <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">
            {stats.dependencyCount}
          </p>
        </div>
      </div>

      {/* Duration, Modules & Tags */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
        {durationLabel ? (
          <Badge variant="outline" className="gap-1 text-[var(--foreground)]">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Est. {durationLabel}
          </Badge>
        ) : null}
        <span className="font-medium text-[var(--foreground)]">Modules:</span>
        {enabledModulesList.length > 0 ? (
          enabledModulesList.map((mod) => (
            <Badge key={mod} variant="secondary" className="capitalize">
              {mod}
            </Badge>
          ))
        ) : (
          <span>None selected</span>
        )}
        {template.tags.map((tag) => (
          <Badge key={tag} variant="outline" className="text-[11px]">
            #{tag}
          </Badge>
        ))}
      </div>

      {/* Schedule Info */}
      {stats.earliestDate ? (
        <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
          <CalendarDays className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          <span>
            Original schedule:{" "}
            <strong className="font-mono text-[var(--foreground)]">{stats.earliestDate}</strong> to{" "}
            <strong className="font-mono text-[var(--foreground)]">
              {stats.latestDate ?? stats.earliestDate}
            </strong>
          </span>
        </div>
      ) : stats.maxOffsetDays !== null ? (
        <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
          <CalendarDays className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          <span>
            Relative schedule:{" "}
            <strong className="font-mono text-[var(--foreground)]">
              Day 1 → Day {stats.maxOffsetDays + 1}
            </strong>{" "}
            (anchored dynamically to the project start date you pick when using this template).
          </span>
        </div>
      ) : null}

      {/* Rich Overview Metadata (Objectives, Roles, Suitable Types, Completion Criteria, Workflow) */}
      {(payload.objectives?.length ?? 0) > 0 ||
      (payload.recommendedRoles?.length ?? 0) > 0 ||
      (payload.suitableProjectTypes?.length ?? 0) > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {(payload.objectives?.length ?? 0) > 0 ? (
            <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--foreground)]">
                <Target className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                Objectives
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-xs text-[var(--muted-foreground)]">
                {payload.objectives!.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="flex flex-col gap-3">
            {(payload.recommendedRoles?.length ?? 0) > 0 ? (
              <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--foreground)]">
                  <Users className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Recommended team roles
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {payload.recommendedRoles!.map((role) => (
                    <Badge key={role} variant="secondary">
                      {role}
                    </Badge>
                  ))}
                </div>
              </section>
            ) : null}

            {(payload.suitableProjectTypes?.length ?? 0) > 0 ? (
              <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--foreground)]">
                  <Sparkles className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Suitable for
                </h3>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted-foreground)]">
                  {payload.suitableProjectTypes!.map((type) => (
                    <li key={type}>• {type}</li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Ordered Phases Overview */}
      {phases.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            Project Phases ({phases.length})
          </h3>
          <ol className="grid gap-2 sm:grid-cols-2">
            {[...phases]
              .sort((a, b) => a.order - b.order)
              .map((phase) => {
                const list = listsByKey.get(phase.taskListKey);
                const ms = phase.milestoneKey ? milestonesByKey.get(phase.milestoneKey) : null;
                return (
                  <li
                    key={phase.key}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
                  >
                    <p className="font-semibold text-[var(--foreground)]">{phase.title}</p>
                    {phase.description ? (
                      <p className="mt-0.5 text-[var(--muted-foreground)]">{phase.description}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                      {list ? <span>List: {list.name}</span> : null}
                      {ms ? (
                        <span className="inline-flex items-center gap-1 text-[var(--primary)]">
                          <Flag className="h-3 w-3" aria-hidden="true" />
                          {ms.title}
                          {ms.dueOffsetDays != null ? ` (Day ${ms.dueOffsetDays + 1})` : ""}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
          </ol>
        </section>
      ) : null}

      {payload.taskLists.length === 0 &&
      payload.tasks.length === 0 &&
      payload.milestones.length === 0 ? (
        <p className="rounded-md border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
          This template is currently blank. Edit it to add task lists, tasks, subtasks, and
          milestones.
        </p>
      ) : null}

      {/* Task Lists, Tasks & Subtasks */}
      {payload.taskLists.map((list) => {
        const listTasks = rootTasksByList.get(list.key) ?? [];
        return (
          <section key={list.key} className="flex flex-col gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">{list.name}</h3>
              {list.description ? (
                <p className="text-xs text-[var(--muted-foreground)]">{list.description}</p>
              ) : null}
            </div>
            {listTasks.length === 0 ? (
              <p className="rounded-md border border-dashed border-[var(--border)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
                No tasks in this list.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">{listTasks.map((t) => renderTaskTree(t))}</ul>
            )}
          </section>
        );
      })}

      {ungroupedRootTasks.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            {payload.taskLists.length > 0 ? "General Tasks" : "Tasks"}
          </h3>
          <ul className="flex flex-col gap-2">
            {ungroupedRootTasks.map((t) => renderTaskTree(t))}
          </ul>
        </section>
      ) : null}

      {/* Milestones */}
      {payload.milestones.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">Milestones</h3>
          <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-[var(--surface)]">
            {payload.milestones.map((ms) => (
              <li
                key={ms.key}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-[var(--foreground)]">{ms.title}</p>
                  {ms.description ? (
                    <p className="text-xs text-[var(--muted-foreground)]">{ms.description}</p>
                  ) : null}
                </div>
                <span className="font-mono text-xs text-[var(--muted-foreground)]">
                  {ms.dueDate
                    ? ms.dueDate
                    : ms.dueOffsetDays != null
                      ? `Day ${ms.dueOffsetDays + 1}`
                      : "No date"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Dependencies */}
      {payload.dependencies.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            Dependencies (Finish to Start)
          </h3>
          <ul className="flex flex-col gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--muted-foreground)]">
            {payload.dependencies.map((dep, idx) => (
              <li key={`${dep.predecessorKey}-${dep.successorKey}-${idx}`}>
                <strong className="text-[var(--foreground)]">
                  {tasksByKey.get(dep.predecessorKey)?.title ?? dep.predecessorKey}
                </strong>{" "}
                →{" "}
                <strong className="text-[var(--foreground)]">
                  {tasksByKey.get(dep.successorKey)?.title ?? dep.successorKey}
                </strong>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Completion Criteria & Workflow */}
      {(payload.completionCriteria?.length ?? 0) > 0 || payload.recommendedWorkflow ? (
        <div className="grid gap-3 md:grid-cols-2">
          {(payload.completionCriteria?.length ?? 0) > 0 ? (
            <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--foreground)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                Completion criteria
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-xs text-[var(--muted-foreground)]">
                {payload.completionCriteria!.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {payload.recommendedWorkflow ? (
            <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--foreground)]">
                <Workflow className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                Recommended workflow
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                {payload.recommendedWorkflow}
              </p>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
