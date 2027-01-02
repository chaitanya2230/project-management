"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
} from "lucide-react";
import { moveTaskAction, updateTaskOwnerFieldsAction } from "@/features/tasks/actions";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import type { TaskItem } from "@/features/tasks/queries";
import {
  isTaskOverdue,
  TASK_PAGE_SIZE,
  TASK_PRIORITY_LABELS,
} from "@/features/tasks/utils";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canEditTask, canManageTaskPlanning } from "@/lib/auth/permissions";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DueDateChip,
  PriorityBadge,
  StatusBadge,
  UserAvatar,
} from "@/components/shared/task-indicators";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { ProjectStatus, TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

interface TaskListTableProps {
  workspaceId: string;
  currentUserId: string;
  userRole: WorkspaceRole;
  items: TaskItem[];
  total: number;
  page: number;
  members: TaskAssigneeOption[];
  showProjectColumn?: boolean;
}

interface ProjectTaskGroup {
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  tasks: TaskItem[];
}

const PRIORITY_SELECT_CLASSES: Record<TaskPriority, string> = {
  urgent:
    "border-[var(--destructive-border)] bg-[var(--destructive-subtle)] text-[var(--destructive)]",
  high: "border-[var(--warning-border)] bg-[var(--warning-subtle)] text-[var(--warning)]",
  medium: "border-[var(--info-border)] bg-[var(--info-subtle)] text-[var(--info)]",
  low: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]",
};

function groupTasksByProject(items: TaskItem[]): ProjectTaskGroup[] {
  const groups = new Map<string, ProjectTaskGroup>();
  for (const task of items) {
    const existing = groups.get(task.projectId);
    if (existing) {
      existing.tasks.push(task);
    } else {
      groups.set(task.projectId, {
        projectId: task.projectId,
        projectName: task.projectName,
        projectStatus: task.projectStatus,
        tasks: [task],
      });
    }
  }
  return Array.from(groups.values());
}

function InlineDueDateInput({
  taskTitle,
  dueDate,
  overdue,
  disabled,
  onCommit,
}: {
  taskTitle: string;
  dueDate: string | null;
  overdue: boolean;
  disabled: boolean;
  onCommit: (nextDate: string | null) => Promise<boolean>;
}) {
  const [draft, setDraft] = React.useState(dueDate ?? "");

  React.useEffect(() => {
    setDraft(dueDate ?? "");
  }, [dueDate]);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    setDraft(nextVal);
    if (nextVal === "") {
      if (dueDate !== null) {
        const ok = await onCommit(null);
        if (!ok) setDraft(dueDate ?? "");
      }
      return;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextVal) && Number(nextVal.slice(0, 4)) >= 1900) {
      if (nextVal !== dueDate) {
        const ok = await onCommit(nextVal);
        if (!ok) setDraft(dueDate ?? "");
      }
    }
  };

  return (
    <Input
      type="date"
      aria-label={`Change due date for ${taskTitle}`}
      disabled={disabled}
      value={draft}
      onChange={(e) => void handleChange(e)}
      onBlur={() => {
        if (draft !== (dueDate ?? "")) {
          setDraft(dueDate ?? "");
        }
      }}
      className={`h-7 w-[142px] rounded-md px-2 font-mono text-xs tabular-nums ${
        overdue
          ? "border-[var(--destructive-border)] bg-[var(--destructive-subtle)] text-[var(--destructive)]"
          : ""
      }`}
    />
  );
}

export function TaskListTable({
  workspaceId,
  currentUserId,
  userRole,
  items,
  total,
  page,
  members,
  showProjectColumn = true,
}: TaskListTableProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const allowEdit = canEditTask(userRole);
  const allowOwnerFields = canManageTaskPlanning(userRole);

  const selectedTask = React.useMemo(
    () => (selectedTaskId ? (items.find((t) => t.id === selectedTaskId) ?? null) : null),
    [items, selectedTaskId],
  );

  const groups = React.useMemo<ProjectTaskGroup[]>(
    () =>
      showProjectColumn
        ? groupTasksByProject(items)
        : [
            {
              projectId: items[0]?.projectId ?? "current",
              projectName: items[0]?.projectName ?? "Project",
              projectStatus: items[0]?.projectStatus ?? "active",
              tasks: items,
            },
          ],
    [items, showProjectColumn],
  );

  const totalPages = Math.max(1, Math.ceil(total / TASK_PAGE_SIZE));
  const pageHref = (targetPage: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", String(targetPage));
    return `${pathname}?${next.toString()}`;
  };

  const handleStatusChange = async (task: TaskItem, nextStatus: TaskStatus) => {
    setErrorMsg(null);
    setBusyTaskId(task.id);
    const result = await moveTaskAction({
      workspaceId,
      taskId: task.id,
      status: nextStatus,
    });
    setBusyTaskId(null);
    if (result.status === "error") {
      setErrorMsg(result.message ?? "Could not update task status.");
    }
  };

  const handleOwnerFieldChange = async (
    task: TaskItem,
    patch: { priority?: TaskPriority; assigneeId?: string | null; dueDate?: string | null },
  ): Promise<boolean> => {
    setErrorMsg(null);
    setBusyTaskId(task.id);
    const result = await updateTaskOwnerFieldsAction({
      workspaceId,
      taskId: task.id,
      ...patch,
    });
    setBusyTaskId(null);
    if (result.status === "error") {
      setErrorMsg(result.message ?? "Could not update task.");
      return false;
    }
    return true;
  };

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
        title="No tasks match your filters"
        description="Try clearing active filters or create a new task to get started."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {errorMsg ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      {groups.map((group) => (
        <section
          key={group.projectId}
          aria-label={showProjectColumn ? `${group.projectName} tasks` : "Tasks"}
          className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-xs)]"
        >
          {showProjectColumn ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--primary-subtle)] text-[var(--primary)]">
                  <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <Link
                  href={`/workspaces/${workspaceId}/projects/${group.projectId}`}
                  className="truncate text-[13.5px] font-semibold text-[var(--foreground)] transition-colors hover:text-[var(--primary)] hover:underline"
                >
                  {group.projectName}
                </Link>
                {group.projectStatus === "archived" ? (
                  <Badge variant="outline">Archived</Badge>
                ) : null}
              </div>
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--muted-foreground)]">
                {group.tasks.length} {group.tasks.length === 1 ? "task" : "tasks"}
              </span>
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)]/70 text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase">
                  <th className="px-4 py-2.5">Task</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Assignee</th>
                  <th className="px-4 py-2.5">Due date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {group.tasks.map((task) => {
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  const isArchived = task.projectStatus === "archived";
                  const canEditStatus = allowEdit && !isArchived;
                  const canEditPlanning = allowOwnerFields && !isArchived;
                  const isBusy = busyTaskId === task.id;
                  return (
                    <tr
                      key={task.id}
                      className="group transition-colors hover:bg-[var(--surface-subtle)]/80"
                    >
                      <td className="max-w-md px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="cursor-pointer rounded-sm text-left text-[13.5px] font-medium text-[var(--foreground)] transition-colors hover:text-[var(--primary)] hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none"
                        >
                          {task.title}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        {canEditStatus ? (
                          <Select
                            aria-label={`Change status for ${task.title}`}
                            disabled={isBusy}
                            value={task.status}
                            onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                            wrapperClassName="w-fit"
                            className="h-7 min-w-[116px] rounded-md pr-7 pl-2 text-xs font-medium"
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {TASK_STATUS_LABELS[s]}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <StatusBadge status={task.status} />
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {canEditPlanning ? (
                          <Select
                            aria-label={`Change priority for ${task.title}`}
                            disabled={isBusy}
                            value={task.priority}
                            onChange={(e) =>
                              void handleOwnerFieldChange(task, {
                                priority: e.target.value as TaskPriority,
                              })
                            }
                            wrapperClassName="w-fit"
                            className={`h-7 min-w-[96px] rounded-md pr-7 pl-2 text-xs font-medium ${PRIORITY_SELECT_CLASSES[task.priority]}`}
                          >
                            {TASK_PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {TASK_PRIORITY_LABELS[p]}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <PriorityBadge priority={task.priority} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--foreground-secondary)]">
                        {canEditPlanning ? (
                          <div className="inline-flex items-center gap-2">
                            {task.assigneeName ? (
                              <UserAvatar name={task.assigneeName} size="xs" />
                            ) : null}
                            <Select
                              aria-label={`Assign ${task.title}`}
                              disabled={isBusy}
                              value={task.assigneeId ?? ""}
                              onChange={(e) =>
                                void handleOwnerFieldChange(task, {
                                  assigneeId: e.target.value ? e.target.value : null,
                                })
                              }
                              wrapperClassName="w-fit"
                              className="h-7 min-w-[128px] max-w-[176px] rounded-md pr-7 pl-2 text-xs font-medium"
                            >
                              <option value="">Unassigned</option>
                              {members.map((m) => (
                                <option key={m.userId} value={m.userId}>
                                  {m.displayName}
                                </option>
                              ))}
                            </Select>
                          </div>
                        ) : task.assigneeName ? (
                          <div className="inline-flex items-center gap-2">
                            <UserAvatar name={task.assigneeName} size="xs" />
                            <span className="max-w-[140px] truncate">{task.assigneeName}</span>
                          </div>
                        ) : (
                          <span className="text-[var(--muted-foreground)]">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {canEditPlanning ? (
                          <InlineDueDateInput
                            taskTitle={task.title}
                            dueDate={task.dueDate}
                            overdue={overdue}
                            disabled={isBusy}
                            onCommit={(nextDate) =>
                              handleOwnerFieldChange(task, { dueDate: nextDate })
                            }
                          />
                        ) : task.dueDate ? (
                          <DueDateChip dueDate={task.dueDate} overdue={overdue} showOverdueLabel />
                        ) : (
                          <span className="text-xs text-[var(--muted-foreground)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">
          <span className="font-mono tabular-nums">
            Page {page} of {totalPages} · {total} tasks
          </span>
          <div className="flex items-center gap-1.5">
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page - 1)}>
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page + 1)}>
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <TaskDetailSheet
        key={selectedTask?.id ?? "none"}
        task={selectedTask}
        open={Boolean(selectedTask)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedTaskId(null);
        }}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        userRole={userRole}
        members={members}
      />
    </div>
  );
}
