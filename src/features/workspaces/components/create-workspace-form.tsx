"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { createWorkspaceAction, type WorkspaceFormState } from "@/features/workspaces/actions";
import { slugifyWorkspaceName } from "@/features/workspaces/schemas";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: WorkspaceFormState = { status: "idle" };

export function CreateWorkspaceForm() {
  const [state, formAction, isPending] = React.useActionState(createWorkspaceAction, INITIAL_STATE);
  const [name, setName] = React.useState("");
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [slug, setSlug] = React.useState("");

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(value.trim() ? slugifyWorkspaceName(value) : "");
    }
  };

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.status === "error" && state.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ws-name">Workspace name</Label>
        <Input
          id="ws-name"
          name="name"
          type="text"
          required
          maxLength={80}
          disabled={isPending}
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="e.g. Product Engineering"
          aria-invalid={Boolean(state.fieldErrors?.name)}
          aria-describedby={state.fieldErrors?.name ? "ws-name-error" : undefined}
        />
        {state.fieldErrors?.name ? (
          <p id="ws-name-error" className="text-xs text-[var(--destructive)]">
            {state.fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ws-slug">URL slug (optional)</Label>
        <Input
          id="ws-slug"
          name="slug"
          type="text"
          maxLength={64}
          disabled={isPending}
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          placeholder="product-engineering"
          aria-invalid={Boolean(state.fieldErrors?.slug)}
          aria-describedby="ws-slug-help"
        />
        <p id="ws-slug-help" className="text-xs text-[var(--muted-foreground)]">
          3–64 characters: lowercase letters, numbers, and hyphens only.
        </p>
        {state.fieldErrors?.slug ? (
          <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.slug}</p>
        ) : null}
      </div>

      <div className="pt-1">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating workspace…
            </>
          ) : (
            "Create workspace"
          )}
        </Button>
      </div>
    </form>
  );
}
