"use client";

import * as React from "react";
import { AlertCircle, Trash2 } from "lucide-react";
import { moveTaskAction } from "@/features/tasks/actions";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { DeleteTaskDialog } from "@/features/tasks/components/delete-task-dialog";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import type { TaskItem } from "@/features/tasks/queries";
import { isTaskOverdue } from "@/features/tasks/utils";
import { TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canDeleteTask, canEditTask } from "@/lib/auth/permissions";
import {
  DueDateChip,
  PriorityBadge,
  UserAvatar,
  getStatusMeta,
} from "@/components/shared/task-indicators";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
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
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; title: string } | null>(
    null,
  );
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
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));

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

      <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
        {TASK_STATUSES.map((status) => {
          const meta = getStatusMeta(status);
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
              className={`flex min-h-[20rem] min-w-[280px] flex-1 flex-col gap-3 rounded-xl border p-3 transition-colors duration-150 md:min-w-0 ${
                isDropTarget
                  ? "border-[var(--primary)] bg-[var(--primary-subtle)]/40 ring-1 ring-[var(--primary)]/30"
                  : "border-[var(--border)] bg-[var(--surface-subtle)]"
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
                  <h2 className="text-[13px] font-semibold text-[var(--foreground)]">
                    {TASK_STATUS_LABELS[status]}
                  </h2>
                </div>
                <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--muted-foreground)]">
                  {columnTasks.length}
                </span>
              </div>

              {columnTasks.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)]/70 px-3 py-8 text-center text-xs text-[var(--muted-foreground)]">
                  {isDropTarget ? "Drop task here" : "No tasks"}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {columnTasks.map((task) => {
                    const overdue = isTaskOverdue(task.dueDate, task.status);
                    const readOnly = !allowEdit || task.projectStatus === "archived";
                    const canDeleteCard =
                      task.projectStatus !== "archived" &&
                      canDeleteTask({
                        actorRole: userRole,
                        actorUserId: currentUserId,
                        taskCreatedBy: task.createdBy,
                      });
                    const isDragging = draggedTaskId === task.id;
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
                        className={`flex flex-col gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-xs)] transition-[border-color,box-shadow,opacity,transform] duration-150 ${
                          !readOnly
                            ? "cursor-grab hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)] active:cursor-grabbing"
                            : ""
                        } ${isDragging ? "scale-[0.99] opacity-55 ring-1 ring-[var(--primary)]" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTask(task)}
                            className="line-clamp-2 cursor-pointer text-left text-[13.5px] leading-snug font-medium text-[var(--foreground)] transition-colors hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-xs"
                          >
                            {task.title}
                          </button>
                          {canDeleteCard ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${task.title}`}
                              onClick={() => setDeleteTarget({ id: task.id, title: task.title })}
                              className="-mt-1 -mr-1 h-6 w-6 shrink-0 text-[var(--muted-foreground)] hover:bg-[var(--destructive-subtle)] hover:text-[var(--destructive)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <PriorityBadge priority={task.priority} />
                          {task.dueDate ? (
                            <DueDateChip dueDate={task.dueDate} overdue={overdue} />
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/80 pt-2.5">
                          <div className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                            {task.assigneeName ? (
                              <>
                                <UserAvatar name={task.assigneeName} size="xs" />
                                <span className="truncate">{task.assigneeName}</span>
                              </>
                            ) : (
                              <span className="text-[11px]">Unassigned</span>
                            )}
                          </div>
                          {!readOnly ? (
                            <Select
                              aria-label={`Move ${task.title} to column`}
                              value={task.status}
                              onChange={(e) => void moveTask(task.id, e.target.value as TaskStatus)}
                              wrapperClassName="w-fit shrink-0"
                              className="h-6 rounded-md py-0 pr-6 pl-2 text-[11px]"
                            >
                              {TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {TASK_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </Select>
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

      <DeleteTaskDialog
        key={deleteTarget?.id ?? "none-delete"}
        workspaceId={workspaceId}
        task={deleteTarget}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteTarget(null);
        }}
        onDeleted={(deletedId) => {
          setTasks((prev) => prev.filter((t) => t.id !== deletedId));
          if (selectedTask?.id === deletedId) setSelectedTask(null);
        }}
      />
    </div>
  );
}
