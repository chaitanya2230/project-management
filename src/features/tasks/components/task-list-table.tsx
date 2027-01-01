"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertCircle, CheckSquare, ChevronLeft, ChevronRight } from "lucide-react";
import { moveTaskAction } from "@/features/tasks/actions";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import type { TaskItem } from "@/features/tasks/queries";
import { isTaskOverdue, TASK_PAGE_SIZE } from "@/features/tasks/utils";
import { TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canEditTask } from "@/lib/auth/permissions";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DueDateChip,
  PriorityBadge,
  StatusBadge,
  UserAvatar,
} from "@/components/shared/task-indicators";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { TaskStatus, WorkspaceRole } from "@/types/domain";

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
  const [selectedTask, setSelectedTask] = React.useState<TaskItem | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const allowEdit = canEditTask(userRole);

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
    <div className="flex flex-col gap-3">
      {errorMsg ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-xs)]">
        <table className="w-full min-w-[700px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase">
              <th className="px-4 py-3">Task</th>
              {showProjectColumn ? <th className="px-4 py-3">Project</th> : null}
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Assignee</th>
              <th className="px-4 py-3">Due date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {items.map((task) => {
              const overdue = isTaskOverdue(task.dueDate, task.status);
              const readOnly = !allowEdit || task.projectStatus === "archived";
              return (
                <tr
                  key={task.id}
                  className="group transition-colors hover:bg-[var(--surface-subtle)]/80"
                >
                  <td className="max-w-sm px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedTask(task)}
                      className="cursor-pointer text-left text-[13.5px] font-medium text-[var(--foreground)] transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-sm"
                    >
                      {task.title}
                    </button>
                  </td>
                  {showProjectColumn ? (
                    <td className="px-4 py-3 text-xs text-[var(--muted-foreground)]">
                      <Link
                        href={`/workspaces/${workspaceId}/projects/${task.projectId}`}
                        className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-medium text-[var(--foreground-secondary)] transition-colors hover:bg-[var(--border)] hover:text-[var(--foreground)]"
                      >
                        {task.projectName}
                      </Link>
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    {readOnly ? (
                      <StatusBadge status={task.status} />
                    ) : (
                      <Select
                        aria-label={`Change status for ${task.title}`}
                        disabled={busyTaskId === task.id}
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
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--foreground-secondary)]">
                    {task.assigneeName ? (
                      <div className="inline-flex items-center gap-2">
                        <UserAvatar name={task.assigneeName} size="xs" />
                        <span className="max-w-[140px] truncate">{task.assigneeName}</span>
                      </div>
                    ) : (
                      <span className="text-[var(--muted-foreground)]">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {task.dueDate ? (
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
          if (!nextOpen) setSelectedTask(null);
        }}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        userRole={userRole}
        members={members}
      />
    </div>
  );
}
