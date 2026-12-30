"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertCircle, CalendarDays } from "lucide-react";
import { moveTaskAction } from "@/features/tasks/actions";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import type { TaskItem } from "@/features/tasks/queries";
import {
  getPriorityBadgeClasses,
  isTaskOverdue,
  TASK_PAGE_SIZE,
  TASK_PRIORITY_LABELS,
} from "@/features/tasks/utils";
import { TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canEditTask } from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
      <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <p className="text-sm font-medium text-[var(--foreground)]">No tasks match your filters</p>
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
          Try clearing filters or create a new task to get started.
        </p>
      </div>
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

      <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted-foreground)]">
              <th className="px-4 py-2.5">Task</th>
              {showProjectColumn ? <th className="px-4 py-2.5">Project</th> : null}
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Priority</th>
              <th className="px-4 py-2.5">Assignee</th>
              <th className="px-4 py-2.5">Due date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {items.map((task) => {
              const overdue = isTaskOverdue(task.dueDate, task.status);
              const readOnly = !allowEdit || task.projectStatus === "archived";
              return (
                <tr key={task.id} className="hover:bg-[var(--surface-muted)]/60">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedTask(task)}
                      className="text-left font-medium text-[var(--foreground)] hover:text-[var(--primary)] hover:underline"
                    >
                      {task.title}
                    </button>
                  </td>
                  {showProjectColumn ? (
                    <td className="px-4 py-3 text-xs text-[var(--muted-foreground)]">
                      <Link
                        href={`/workspaces/${workspaceId}/projects/${task.projectId}`}
                        className="hover:text-[var(--foreground)] hover:underline"
                      >
                        {task.projectName}
                      </Link>
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    {readOnly ? (
                      <Badge variant="outline">{TASK_STATUS_LABELS[task.status]}</Badge>
                    ) : (
                      <select
                        aria-label={`Change status for ${task.title}`}
                        disabled={busyTaskId === task.id}
                        value={task.status}
                        onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                        className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {TASK_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${getPriorityBadgeClasses(task.priority)}`}
                    >
                      {TASK_PRIORITY_LABELS[task.priority]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--muted-foreground)]">
                    {task.assigneeName ?? "Unassigned"}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {task.dueDate ? (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          overdue
                            ? "font-medium text-[var(--destructive)]"
                            : "text-[var(--muted-foreground)]"
                        }`}
                      >
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {task.dueDate}
                        {overdue ? " (Overdue)" : ""}
                      </span>
                    ) : (
                      <span className="text-[var(--muted-foreground)]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
          <span>
            Page {page} of {totalPages} ({total} tasks)
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page - 1)}>Previous</Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page + 1)}>Next</Link>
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
