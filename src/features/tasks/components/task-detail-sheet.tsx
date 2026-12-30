"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { deleteTaskAction, updateTaskAction, type TaskFormState } from "@/features/tasks/actions";
import type { TaskItem } from "@/features/tasks/queries";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canDeleteTask, canEditTask } from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: TaskFormState = { status: "idle" };

const selectClasses =
  "flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] disabled:cursor-not-allowed disabled:opacity-50";

interface TaskDetailSheetProps {
  task: TaskItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  currentUserId: string;
  userRole: WorkspaceRole;
  members: TaskAssigneeOption[];
}

export function TaskDetailSheet({
  task,
  open,
  onOpenChange,
  workspaceId,
  currentUserId,
  userRole,
  members,
}: TaskDetailSheetProps) {
  const [editState, editAction, editPending] = React.useActionState(
    updateTaskAction,
    INITIAL_STATE,
  );
  const [deleteState, deleteAction, deletePending] = React.useActionState(
    deleteTaskAction,
    INITIAL_STATE,
  );

  React.useEffect(() => {
    if (deleteState.status === "success") {
      onOpenChange(false);
    }
  }, [deleteState.status, onOpenChange]);

  if (!task) return null;

  const isArchived = task.projectStatus === "archived";
  const allowEdit = canEditTask(userRole) && !isArchived;
  const allowDelete =
    canDeleteTask({
      actorRole: userRole,
      actorUserId: currentUserId,
      taskCreatedBy: task.createdBy,
    }) && !isArchived;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-md flex-col gap-5 overflow-y-auto p-6">
        <SheetHeader>
          <SheetTitle className="not-sr-only text-left text-base font-semibold text-[var(--foreground)]">
            {task.title}
          </SheetTitle>
          <p className="text-left text-xs text-[var(--muted-foreground)]">
            Project: {task.projectName}
            {isArchived ? " (Archived — read-only)" : ""}
          </p>
        </SheetHeader>

        <form action={editAction} noValidate className="flex flex-col gap-4">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="taskId" value={task.id} />

          {editState.status === "error" && editState.message ? (
            <Alert variant="destructive" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{editState.message}</span>
            </Alert>
          ) : null}
          {editState.status === "success" && editState.message ? (
            <Alert variant="success" role="status">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{editState.message}</span>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="detail-task-title">Title</Label>
            <Input
              id="detail-task-title"
              name="title"
              defaultValue={task.title}
              maxLength={200}
              disabled={!allowEdit || editPending}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="detail-task-status">Status</Label>
              <select
                id="detail-task-status"
                name="status"
                defaultValue={task.status}
                disabled={!allowEdit || editPending}
                className={selectClasses}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="detail-task-priority">Priority</Label>
              <select
                id="detail-task-priority"
                name="priority"
                defaultValue={task.priority}
                disabled={!allowEdit || editPending}
                className={selectClasses}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="detail-task-assignee">Assignee</Label>
              <select
                id="detail-task-assignee"
                name="assigneeId"
                defaultValue={task.assigneeId ?? ""}
                disabled={!allowEdit || editPending}
                className={selectClasses}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="detail-task-due">Due date</Label>
              <Input
                id="detail-task-due"
                name="dueDate"
                type="date"
                defaultValue={task.dueDate ?? ""}
                disabled={!allowEdit || editPending}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="detail-task-description">Description</Label>
            <textarea
              id="detail-task-description"
              name="description"
              rows={4}
              maxLength={5000}
              defaultValue={task.description ?? ""}
              disabled={!allowEdit || editPending}
              className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          {allowEdit ? (
            <Button type="submit" disabled={editPending}>
              {editPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          ) : null}
        </form>

        {allowDelete ? (
          <form action={deleteAction} className="mt-auto border-t border-[var(--border)] pt-4">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="taskId" value={task.id} />
            {deleteState.status === "error" && deleteState.message ? (
              <Alert variant="destructive" role="alert" className="mb-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{deleteState.message}</span>
              </Alert>
            ) : null}
            <Button type="submit" variant="destructive" size="sm" disabled={deletePending}>
              {deletePending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              Delete task
            </Button>
          </form>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
