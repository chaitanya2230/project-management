import { CalendarDays, CheckSquare, Flag, GitBranch, Layers } from "lucide-react";
import type { ProjectTemplateItem } from "@/features/templates/queries";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { TASK_STATUS_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";

interface TemplatePreviewContentProps {
  template: ProjectTemplateItem;
}

export function TemplatePreviewContent({ template }: TemplatePreviewContentProps) {
  const { payload, stats } = template;
  const tasksByKey = new Map(payload.tasks.map((t) => [t.key, t]));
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
    if (task.listKey && payload.taskLists.some((l) => l.key === task.listKey)) {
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

  const renderTaskTree = (task: (typeof payload.tasks)[number], depth = 0) => {
    const children = subtasksByParent.get(task.key) ?? [];
    return (
      <li
        key={task.key}
        className={depth > 0 ? "mt-1.5 ml-5 border-l border-[var(--border)] pl-3" : ""}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="font-medium text-[var(--foreground)]">{task.title}</p>
            {task.description ? (
              <p className="mt-0.5 line-clamp-2 text-xs text-[var(--muted-foreground)]">
                {task.description}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="outline">{TASK_STATUS_LABELS[task.status]}</Badge>
            <Badge variant="secondary">{TASK_PRIORITY_LABELS[task.priority]}</Badge>
            {task.startDate || task.dueDate ? (
              <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                {task.startDate ?? "—"} → {task.dueDate ?? "—"}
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
      <div className="grid gap-3 sm:grid-cols-4">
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
            Tasks / Subtasks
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

      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
        <span className="font-medium text-[var(--foreground)]">Included modules:</span>
        {enabledModulesList.length > 0 ? (
          enabledModulesList.map((mod) => (
            <Badge key={mod} variant="secondary" className="capitalize">
              {mod}
            </Badge>
          ))
        ) : (
          <span>None selected</span>
        )}
      </div>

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
      ) : null}

      {payload.taskLists.length === 0 &&
      payload.tasks.length === 0 &&
      payload.milestones.length === 0 ? (
        <p className="rounded-md border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
          This template is currently blank. Edit it to add task lists, tasks, subtasks, and
          milestones.
        </p>
      ) : null}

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
                  {ms.dueDate ?? "No date"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
    </div>
  );
}
