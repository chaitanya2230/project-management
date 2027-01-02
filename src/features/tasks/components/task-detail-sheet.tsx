"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, FolderKanban, Loader2, Trash2 } from "lucide-react";
import { deleteTaskAction, updateTaskAction, type TaskFormState } from "@/features/tasks/actions";
import type { TaskItem } from "@/features/tasks/queries";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import type { TaskAssigneeOption } from "@/features/tasks/components/create-task-form";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canDeleteTask, canEditTask, canManageTaskPlanning } from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: TaskFormState = { status: "idle" };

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

  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  React.useEffect(() => {
    if (deleteState.status === "success") {
      setConfirmingDelete(false);
      onOpenChange(false);
    }
  }, [deleteState.status, onOpenChange]);

  if (!task) return null;

  const isArchived = task.projectStatus === "archived";
  const allowEdit = canEditTask(userRole) && !isArchived;
  const allowOwnerFields = canManageTaskPlanning(userRole) && !isArchived;
  const allowDelete =
    canDeleteTask({
      actorRole: userRole,
      actorUserId: currentUserId,
      taskCreatedBy: task.createdBy,
    }) && !isArchived;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-[480px] flex-col gap-0 p-0">
        <SheetHeader className="border-b border-[var(--border)] px-6 py-5">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--foreground-secondary)]">
              <FolderKanban className="h-3 w-3" aria-hidden="true" />
              {task.projectName}
            </span>
            {isArchived ? <Badge variant="outline">Archived · Read-only</Badge> : null}
          </div>
          <SheetTitle className="not-sr-only text-left text-base font-semibold text-[var(--foreground)]">
            {task.title}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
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
                aria-invalid={Boolean(editState.fieldErrors?.title)}
              />
              {editState.fieldErrors?.title ? (
                <p className="text-xs text-[var(--destructive)]">{editState.fieldErrors.title}</p>
              ) : null}
            </div>

            <div className="grid gap-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="detail-task-status">Status</Label>
                <Select
                  id="detail-task-status"
                  name="status"
                  defaultValue={task.status}
                  disabled={!allowEdit || editPending}
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="detail-task-priority">Priority</Label>
                <Select
                  id="detail-task-priority"
                  name="priority"
                  defaultValue={task.priority}
                  disabled={!allowOwnerFields || editPending}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="detail-task-assignee">Assignee</Label>
                <Select
                  id="detail-task-assignee"
                  name="assigneeId"
                  defaultValue={task.assigneeId ?? ""}
                  disabled={!allowOwnerFields || editPending}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.displayName}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="detail-task-start">Start date</Label>
                <Input
                  id="detail-task-start"
                  name="startDate"
                  type="date"
                  defaultValue={task.startDate ?? ""}
                  disabled={!allowOwnerFields || editPending}
                  aria-invalid={Boolean(editState.fieldErrors?.startDate)}
                />
                {editState.fieldErrors?.startDate ? (
                  <p className="text-xs text-[var(--destructive)]">
                    {editState.fieldErrors.startDate}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="detail-task-due">Due date</Label>
                <Input
                  id="detail-task-due"
                  name="dueDate"
                  type="date"
                  defaultValue={task.dueDate ?? ""}
                  disabled={!allowOwnerFields || editPending}
                  aria-invalid={Boolean(editState.fieldErrors?.dueDate)}
                />
                {editState.fieldErrors?.dueDate ? (
                  <p className="text-xs text-[var(--destructive)]">
                    {editState.fieldErrors.dueDate}
                  </p>
                ) : null}
              </div>
              {allowEdit && !allowOwnerFields ? (
                <p className="text-[11px] text-[var(--muted-foreground)] sm:col-span-2">
                  Only workspace owners can change priority, assignee, start date, or due date.
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="detail-task-description">Description</Label>
              <Textarea
                id="detail-task-description"
                name="description"
                rows={5}
                maxLength={5000}
                defaultValue={task.description ?? ""}
                placeholder="Add acceptance criteria or implementation notes."
                disabled={!allowEdit || editPending}
              />
            </div>

            {allowEdit ? (
              <div className="pt-1">
                <Button type="submit" disabled={editPending} className="w-full sm:w-auto">
                  {editPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    "Save changes"
                  )}
                </Button>
              </div>
            ) : null}
          </form>
        </div>

        {allowDelete ? (
          <form
            action={deleteAction}
            className="flex flex-col gap-3 border-t border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-4"
          >
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="taskId" value={task.id} />
            {deleteState.status === "error" && deleteState.message ? (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{deleteState.message}</span>
              </Alert>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--muted-foreground)]">
                {confirmingDelete
                  ? "Confirm permanent deletion?"
                  : "Permanently remove this task."}
              </span>
              {confirmingDelete ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deletePending}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="destructive" size="sm" disabled={deletePending}>
                    {deletePending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    Confirm delete
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmingDelete(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete task
                </Button>
              )}
            </div>
          </form>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
