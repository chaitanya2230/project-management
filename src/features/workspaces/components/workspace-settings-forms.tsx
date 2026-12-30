"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import {
  deleteWorkspaceAction,
  updateWorkspaceAction,
  type WorkspaceFormState,
} from "@/features/workspaces/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: WorkspaceFormState = { status: "idle" };

interface UpdateWorkspaceFormProps {
  workspaceId: string;
  name: string;
  slug: string;
  canEdit: boolean;
}

export function UpdateWorkspaceForm({
  workspaceId,
  name,
  slug,
  canEdit,
}: UpdateWorkspaceFormProps) {
  const [state, formAction, isPending] = React.useActionState(updateWorkspaceAction, INITIAL_STATE);

  return (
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
        <Label htmlFor="edit-ws-name">Workspace name</Label>
        <Input
          id="edit-ws-name"
          name="name"
          defaultValue={name}
          maxLength={80}
          disabled={!canEdit || isPending}
          aria-invalid={Boolean(state.fieldErrors?.name)}
        />
        {state.fieldErrors?.name ? (
          <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.name}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="edit-ws-slug">URL slug</Label>
        <Input
          id="edit-ws-slug"
          name="slug"
          defaultValue={slug}
          maxLength={64}
          disabled={!canEdit || isPending}
          aria-invalid={Boolean(state.fieldErrors?.slug)}
        />
        {state.fieldErrors?.slug ? (
          <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.slug}</p>
        ) : null}
      </div>

      {canEdit ? (
        <div>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              "Save workspace"
            )}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-[var(--muted-foreground)]">
          Only workspace owners and admins can edit workspace details.
        </p>
      )}
    </form>
  );
}

interface DeleteWorkspaceFormProps {
  workspaceId: string;
  workspaceName: string;
}

export function DeleteWorkspaceForm({ workspaceId, workspaceName }: DeleteWorkspaceFormProps) {
  const [state, formAction, isPending] = React.useActionState(deleteWorkspaceAction, INITIAL_STATE);
  const [confirmName, setConfirmName] = React.useState("");
  const isMatch = confirmName.trim() === workspaceName;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="workspaceId" value={workspaceId} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="delete-ws-confirm">
          Type <span className="font-mono font-semibold">{workspaceName}</span> to permanently
          delete this workspace
        </Label>
        <Input
          id="delete-ws-confirm"
          name="confirmName"
          value={confirmName}
          onChange={(e) => setConfirmName(e.target.value)}
          disabled={isPending}
          placeholder={workspaceName}
        />
        {state.fieldErrors?.confirmName ? (
          <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.confirmName}</p>
        ) : null}
      </div>

      <div>
        <Button type="submit" variant="destructive" disabled={!isMatch || isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Deleting…
            </>
          ) : (
            <>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete workspace
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
