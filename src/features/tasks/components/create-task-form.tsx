"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, X } from "lucide-react";
import { createTaskAction, type TaskFormState } from "@/features/tasks/actions";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { canManageTaskPlanning } from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { WorkspaceRole } from "@/types/domain";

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
  userRole: WorkspaceRole;
  projects: TaskProjectOption[];
  members: TaskAssigneeOption[];
  defaultProjectId?: string;
  initialProjectId?: string;
  defaultOpen?: boolean;
}

export function CreateTaskForm({
  workspaceId,
  userRole,
  projects,
  members,
  defaultProjectId,
  initialProjectId,
  defaultOpen = false,
}: CreateTaskFormProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [formKey, setFormKey] = React.useState(0);
  const [selectedProjectId, setSelectedProjectId] = React.useState(
    defaultProjectId ?? initialProjectId ?? projects[0]?.id ?? "",
  );
  const [state, formAction, isPending] = React.useActionState(createTaskAction, INITIAL_STATE);
  const allowOwnerFields = canManageTaskPlanning(userRole);
  const lastHandledStateRef = React.useRef<TaskFormState | null>(null);

  React.useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  React.useEffect(() => {
    if (defaultProjectId) {
      setSelectedProjectId(defaultProjectId);
    } else if (initialProjectId && projects.some((p) => p.id === initialProjectId)) {
      setSelectedProjectId(initialProjectId);
    }
  }, [defaultProjectId, initialProjectId, projects]);

  React.useEffect(() => {
    if (state.status === "success" && lastHandledStateRef.current !== state) {
      lastHandledStateRef.current = state;
      setFormKey((k) => k + 1);
    }
  }, [state]);

  if (projects.length === 0) {
    return null;
  }

  if (!open) {
    return (
      <div>
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New task
        </Button>
      </div>
    );
  }

  const effectiveProjectId =
    defaultProjectId ??
    (projects.some((p) => p.id === selectedProjectId) ? selectedProjectId : projects[0]?.id ?? "");

  return (
    <Card className="tb-animate-in w-full border-[var(--primary-border)]">
      <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <CardTitle className="text-base">Create task</CardTitle>
          <CardDescription>
            {allowOwnerFields
              ? "Add a task to an active project with optional priority, assignee, start date, and due date."
              : "Add a task to an active project. Owners can set priority, assignee, and dates."}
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
      <CardContent className="pt-5">
        <form key={formKey} action={formAction} noValidate className="flex flex-col gap-4">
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
              <span>{state.message} Add another task below or close when finished.</span>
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

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {defaultProjectId ? (
              <input type="hidden" name="projectId" value={defaultProjectId} />
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="task-project">Project</Label>
                <Select
                  id="task-project"
                  name="projectId"
                  value={effectiveProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  disabled={isPending}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-status">Status</Label>
              <Select id="task-status" name="status" defaultValue="todo" disabled={isPending}>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <Select
                id="task-priority"
                name="priority"
                defaultValue="medium"
                disabled={isPending || !allowOwnerFields}
                aria-invalid={Boolean(state.fieldErrors?.priority)}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
              {state.fieldErrors?.priority ? (
                <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.priority}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-assignee">Assignee</Label>
              <Select
                id="task-assignee"
                name="assigneeId"
                defaultValue=""
                disabled={isPending || !allowOwnerFields}
                aria-invalid={Boolean(state.fieldErrors?.assigneeId)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName}
                  </option>
                ))}
              </Select>
              {state.fieldErrors?.assigneeId ? (
                <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.assigneeId}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-start">Start date</Label>
              <Input
                id="task-start"
                name="startDate"
                type="date"
                disabled={isPending || !allowOwnerFields}
                aria-invalid={Boolean(state.fieldErrors?.startDate)}
              />
              {state.fieldErrors?.startDate ? (
                <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.startDate}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                name="dueDate"
                type="date"
                disabled={isPending || !allowOwnerFields}
                aria-invalid={Boolean(state.fieldErrors?.dueDate)}
              />
              {state.fieldErrors?.dueDate ? (
                <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.dueDate}</p>
              ) : null}
            </div>
          </div>

          {!allowOwnerFields ? (
            <p className="text-xs text-[var(--muted-foreground)]">
              Only workspace owners can set priority, assignee, start date, or due date.
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-description">Description (optional)</Label>
            <Textarea
              id="task-description"
              name="description"
              rows={2}
              maxLength={5000}
              disabled={isPending}
              placeholder="Add acceptance criteria or helpful context."
              aria-invalid={Boolean(state.fieldErrors?.description)}
            />
            {state.fieldErrors?.description ? (
              <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.description}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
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
