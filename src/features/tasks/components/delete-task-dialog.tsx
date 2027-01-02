"use client";

import * as React from "react";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { deleteTaskAction, type TaskFormState } from "@/features/tasks/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const INITIAL_STATE: TaskFormState = { status: "idle" };

interface DeleteTaskDialogProps {
  workspaceId: string;
  task: { id: string; title: string } | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (taskId: string) => void;
}

export function DeleteTaskDialog({
  workspaceId,
  task,
  onOpenChange,
  onDeleted,
}: DeleteTaskDialogProps) {
  const [state, formAction, isPending] = React.useActionState(deleteTaskAction, INITIAL_STATE);

  React.useEffect(() => {
    if (state.status === "success" && task) {
      onDeleted?.(task.id);
      onOpenChange(false);
    }
  }, [onDeleted, onOpenChange, state.status, task]);

  return (
    <Dialog open={Boolean(task)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete task?</DialogTitle>
          <DialogDescription>
            This permanently deletes{" "}
            <span className="font-medium text-[var(--foreground)]">{task?.title ?? "this task"}</span>.
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {state.status === "error" && state.message ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </Alert>
        ) : null}

        <form action={formAction}>
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="taskId" value={task?.id ?? ""} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" size="sm" disabled={isPending || !task}>
              {isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete task
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
