"use client";

import * as React from "react";
import { AlertCircle, Archive, ArchiveRestore, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import {
  deleteProjectAction,
  setProjectStatusAction,
  updateProjectAction,
  type ProjectFormState,
} from "@/features/projects/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectStatus } from "@/types/domain";

const INITIAL_STATE: ProjectFormState = { status: "idle" };

interface ProjectDetailControlsProps {
  workspaceId: string;
  projectId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  canEdit: boolean;
  canDelete: boolean;
}

export function ProjectDetailControls({
  workspaceId,
  projectId,
  name,
  description,
  status,
  canEdit,
  canDelete,
}: ProjectDetailControlsProps) {
  const [editState, editAction, editPending] = React.useActionState(
    updateProjectAction,
    INITIAL_STATE,
  );
  const [statusState, statusAction, statusPending] = React.useActionState(
    setProjectStatusAction,
    INITIAL_STATE,
  );
  const [deleteState, deleteAction, deletePending] = React.useActionState(
    deleteProjectAction,
    INITIAL_STATE,
  );
  const [confirmName, setConfirmName] = React.useState("");

  if (!canEdit && !canDelete) {
    return null;
  }

  const nextStatus: ProjectStatus = status === "active" ? "archived" : "active";

  return (
    <div className="flex flex-col gap-5 border-t border-[var(--border)] pt-6">
      <div className="space-y-0.5">
        <h2 className="text-base font-semibold tracking-tight text-[var(--foreground)]">
          Project settings
        </h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Manage metadata, archive status, and deletion controls for this project.
        </p>
      </div>

      {canEdit ? (
        <Card>
          <CardHeader className="border-b border-[var(--border)] pb-4">
            <CardTitle className="text-sm">Details &amp; visibility</CardTitle>
            <CardDescription>Update the project name or description.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 pt-5">
            <form action={editAction} noValidate className="flex flex-col gap-4">
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="projectId" value={projectId} />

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
                <Label htmlFor="edit-project-name">Project name</Label>
                <Input
                  id="edit-project-name"
                  name="name"
                  type="text"
                  required
                  maxLength={100}
                  defaultValue={name}
                  disabled={editPending}
                  aria-invalid={Boolean(editState.fieldErrors?.name)}
                />
                {editState.fieldErrors?.name ? (
                  <p className="text-xs text-[var(--destructive)]">{editState.fieldErrors.name}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-project-description">Description</Label>
                <Textarea
                  id="edit-project-description"
                  name="description"
                  rows={3}
                  maxLength={2000}
                  defaultValue={description ?? ""}
                  disabled={editPending}
                  aria-invalid={Boolean(editState.fieldErrors?.description)}
                />
                {editState.fieldErrors?.description ? (
                  <p className="text-xs text-[var(--destructive)]">
                    {editState.fieldErrors.description}
                  </p>
                ) : null}
              </div>

              <div>
                <Button type="submit" size="sm" disabled={editPending}>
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
            </form>

            <div className="border-t border-[var(--border)] pt-4">
              <form action={statusAction} className="flex flex-col gap-3">
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="status" value={nextStatus} />

                {statusState.status === "error" && statusState.message ? (
                  <Alert variant="destructive" role="alert">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{statusState.message}</span>
                  </Alert>
                ) : null}
                {statusState.status === "success" && statusState.message ? (
                  <Alert variant="success" role="status">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{statusState.message}</span>
                  </Alert>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[var(--foreground)]">
                      {status === "active" ? "Archive project" : "Restore project"}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {status === "active"
                        ? "Archived projects are kept read-only for reference and hidden from active lists."
                        : "Restore this project to make its tasks editable again."}
                    </p>
                  </div>
                  <Button type="submit" variant="outline" size="sm" disabled={statusPending}>
                    {statusPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : status === "active" ? (
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    )}
                    {status === "active" ? "Archive" : "Restore"}
                  </Button>
                </div>
              </form>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {canDelete ? (
        <Card className="border-[var(--destructive-border)]">
          <CardHeader className="border-b border-[var(--destructive-border)]/60 bg-[var(--destructive-subtle)]/40 pb-4">
            <CardTitle className="text-sm text-[var(--destructive)]">Danger zone</CardTitle>
            <CardDescription>
              Permanently delete this project. Type{" "}
              <span className="font-mono font-semibold text-[var(--foreground)]">{name}</span> to
              confirm.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <form action={deleteAction} noValidate className="flex flex-col gap-3">
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="projectId" value={projectId} />

              {deleteState.status === "error" && deleteState.message ? (
                <Alert variant="destructive" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{deleteState.message}</span>
                </Alert>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="delete-project-confirm">Confirm project name</Label>
                <Input
                  id="delete-project-confirm"
                  name="confirmName"
                  type="text"
                  required
                  value={confirmName}
                  onChange={(e) => setConfirmName(e.target.value)}
                  disabled={deletePending}
                  placeholder={name}
                  aria-invalid={Boolean(deleteState.fieldErrors?.confirmName)}
                />
                {deleteState.fieldErrors?.confirmName ? (
                  <p className="text-xs text-[var(--destructive)]">
                    {deleteState.fieldErrors.confirmName}
                  </p>
                ) : null}
              </div>

              <div>
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={deletePending || confirmName.trim() !== name}
                >
                  {deletePending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  Delete project
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
