"use client";

import * as React from "react";
import { AlertCircle, CalendarDays } from "lucide-react";
import { moveTaskAction } from "@/features/tasks/actions";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import type { TaskItem } from "@/features/tasks/queries";
import {
  getPriorityBadgeClasses,
  isTaskOverdue,
  TASK_PRIORITY_LABELS,
} from "@/features/tasks/utils";
import { TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canEditTask } from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import type { TaskStatus, WorkspaceRole } from "@/types/domain";

interface TaskKanbanBoardProps {
  workspaceId: string;
  currentUserId: string;
  userRole: WorkspaceRole;
  initialTasks: TaskItem[];
  members: TaskAssigneeOption[];
}

export function TaskKanbanBoard({
  workspaceId,
  currentUserId,
  userRole,
  initialTasks,
  members,
}: TaskKanbanBoardProps) {
  const [tasks, setTasks] = React.useState<TaskItem[]>(initialTasks);
  const [selectedTask, setSelectedTask] = React.useState<TaskItem | null>(null);
  const [draggedTaskId, setDraggedTaskId] = React.useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = React.useState<TaskStatus | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const allowEdit = canEditTask(userRole);

  React.useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const moveTask = async (taskId: string, nextStatus: TaskStatus) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === nextStatus) return;
    if (!allowEdit || target.projectStatus === "archived") return;

    setErrorMsg(null);
    const snapshot = tasks;
    // Optimistic update with rollback on server error
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
    );

    const result = await moveTaskAction({
      workspaceId,
      taskId,
      status: nextStatus,
    });

    if (result.status === "error") {
      setTasks(snapshot);
      setErrorMsg(result.message ?? "Could not move task. Changes were reverted.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {errorMsg ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks.filter((t) => t.status === status);
          const isDropTarget = dragOverColumn === status;
          return (
            <section
              key={status}
              aria-label={`${TASK_STATUS_LABELS[status]} column`}
              onDragOver={(e) => {
                if (!allowEdit) return;
                e.preventDefault();
                setDragOverColumn(status);
              }}
              onDragLeave={() => {
                if (dragOverColumn === status) setDragOverColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                const droppedId = e.dataTransfer.getData("text/plain") || draggedTaskId;
                setDraggedTaskId(null);
                if (droppedId) {
                  void moveTask(droppedId, status);
                }
              }}
              className={`flex min-h-[16rem] flex-col gap-3 rounded-lg border p-3 transition-colors ${
                isDropTarget
                  ? "border-[var(--primary)] bg-[var(--primary-subtle)]/40"
                  : "border-[var(--border)] bg-[var(--surface-muted)]"
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-[var(--foreground)]">
                  {TASK_STATUS_LABELS[status]}
                </h2>
                <Badge variant="outline">{columnTasks.length}</Badge>
              </div>

              {columnTasks.length === 0 ? (
                <p className="rounded-md border border-dashed border-[var(--border)] px-3 py-6 text-center text-xs text-[var(--muted-foreground)]">
                  No tasks
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {columnTasks.map((task) => {
                    const overdue = isTaskOverdue(task.dueDate, task.status);
                    const readOnly = !allowEdit || task.projectStatus === "archived";
                    return (
                      <article
                        key={task.id}
                        draggable={!readOnly}
                        onDragStart={(e) => {
                          if (readOnly) return;
                          setDraggedTaskId(task.id);
                          e.dataTransfer.setData("text/plain", task.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className="flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedTask(task)}
                          className="text-left text-sm font-medium text-[var(--foreground)] hover:text-[var(--primary)] hover:underline"
                        >
                          {task.title}
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-medium ${getPriorityBadgeClasses(task.priority)}`}
                          >
                            {TASK_PRIORITY_LABELS[task.priority]}
                          </span>
                          {task.dueDate ? (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                overdue
                                  ? "font-medium text-[var(--destructive)]"
                                  : "text-[var(--muted-foreground)]"
                              }`}
                            >
                              <CalendarDays className="h-3 w-3" aria-hidden="true" />
                              {task.dueDate}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 text-xs text-[var(--muted-foreground)]">
                          <span className="truncate">{task.assigneeName ?? "Unassigned"}</span>
                          {!readOnly ? (
                            <select
                              aria-label={`Move ${task.title} to column`}
                              value={task.status}
                              onChange={(e) => void moveTask(task.id, e.target.value as TaskStatus)}
                              className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-xs text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                            >
                              {TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {TASK_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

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
