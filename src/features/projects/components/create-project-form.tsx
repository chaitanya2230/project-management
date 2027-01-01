"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, LayoutTemplate, Loader2, Plus, X } from "lucide-react";
import { createProjectAction, type ProjectFormState } from "@/features/projects/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: ProjectFormState = { status: "idle" };

interface CreateProjectFormProps {
  workspaceId: string;
}

export function CreateProjectForm({ workspaceId }: CreateProjectFormProps) {
  const [open, setOpen] = React.useState(false);
  const [state, formAction, isPending] = React.useActionState(createProjectAction, INITIAL_STATE);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New project (From scratch)
        </Button>
        <Button asChild type="button" variant="outline" size="sm">
          <Link href={`/workspaces/${workspaceId}/templates`}>
            <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
            From template
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Create project</CardTitle>
          <CardDescription>
            Visible to all members of this workspace. Or{" "}
            <Link
              href={`/workspaces/${workspaceId}/templates`}
              className="font-medium text-[var(--primary)] hover:underline"
            >
              create from a template
            </Link>
            .
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close create project form"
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="project-name">Project name</Label>
            <Input
              id="project-name"
              name="name"
              type="text"
              required
              maxLength={100}
              disabled={isPending}
              placeholder="e.g. Website Redesign"
              aria-invalid={Boolean(state.fieldErrors?.name)}
              aria-describedby={state.fieldErrors?.name ? "project-name-error" : undefined}
            />
            {state.fieldErrors?.name ? (
              <p id="project-name-error" className="text-xs text-[var(--destructive)]">
                {state.fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="project-description">Description (optional)</Label>
            <textarea
              id="project-description"
              name="description"
              rows={3}
              maxLength={2000}
              disabled={isPending}
              placeholder="Briefly describe the project goals and scope."
              aria-invalid={Boolean(state.fieldErrors?.description)}
              aria-describedby={
                state.fieldErrors?.description ? "project-description-error" : undefined
              }
              className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-[var(--destructive)]"
            />
            {state.fieldErrors?.description ? (
              <p id="project-description-error" className="text-xs text-[var(--destructive)]">
                {state.fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating…
                </>
              ) : (
                "Create project"
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
