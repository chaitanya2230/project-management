"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, X } from "lucide-react";
import { createTaskAction, type TaskFormState } from "@/features/tasks/actions";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: TaskFormState = { status: "idle" };

export interface TaskProjectOption {
  id: string;
  name: string;
}

export interface TaskAssigneeOption {
  userId: string;
  displayName: string;
}

interface CreateTaskFormProps {
  workspaceId: string;
  projects: TaskProjectOption[];
  members: TaskAssigneeOption[];
  defaultProjectId?: string;
}

const selectClasses =
  "flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] disabled:cursor-not-allowed disabled:opacity-50";

export function CreateTaskForm({
  workspaceId,
  projects,
  members,
  defaultProjectId,
}: CreateTaskFormProps) {
  const [open, setOpen] = React.useState(false);
  const [state, formAction, isPending] = React.useActionState(createTaskAction, INITIAL_STATE);

  if (projects.length === 0) {
    return null;
  }

  if (!open) {
    return (
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        New task
      </Button>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Create task</CardTitle>
          <CardDescription>
            Add a task to an active project. Assignees are limited to workspace members.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close create task form"
          onClick={() => setOpen(false)}
          disabled={isPending}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </CardHeader>
      <CardContent>
        <form action={formAction} noValidate className="flex flex-col gap-4">
          <input type="hidden" name="workspaceId" value={workspaceId} />

          {state.status === "error" && state.message ? (
            <Alert variant="destructive" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{state.message}</span>
            </Alert>
          ) : null}
          {state.status === "success" && state.message ? (
            <Alert variant="success" role="status">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{state.message}</span>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              name="title"
              type="text"
              required
              maxLength={200}
              disabled={isPending}
              placeholder="e.g. Draft release checklist"
              aria-invalid={Boolean(state.fieldErrors?.title)}
            />
            {state.fieldErrors?.title ? (
              <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.title}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {defaultProjectId ? (
              <input type="hidden" name="projectId" value={defaultProjectId} />
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-project">Project</Label>
                <select
                  id="task-project"
                  name="projectId"
                  defaultValue={projects[0]?.id}
                  disabled={isPending}
                  className={selectClasses}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
                name="status"
                defaultValue="todo"
                disabled={isPending}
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
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
                name="priority"
                defaultValue="medium"
                disabled={isPending}
                className={selectClasses}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-assignee">Assignee</Label>
              <select
                id="task-assignee"
                name="assigneeId"
                defaultValue=""
                disabled={isPending}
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
              <Label htmlFor="task-due">Due date</Label>
              <Input id="task-due" name="dueDate" type="date" disabled={isPending} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-description">Description (optional)</Label>
            <textarea
              id="task-description"
              name="description"
              rows={2}
              maxLength={5000}
              disabled={isPending}
              placeholder="Add acceptance criteria or helpful context."
              className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating…
                </>
              ) : (
                "Create task"
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
