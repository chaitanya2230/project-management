"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { updateProfileAction, type AuthFormState } from "@/features/auth/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: AuthFormState = { status: "idle" };

interface ProfileFormProps {
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
}

export function ProfileForm({ displayName, avatarUrl, email }: ProfileFormProps) {
  const [state, formAction, isPending] = React.useActionState(updateProfileAction, INITIAL_STATE);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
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
        <Label htmlFor="profile-display-name">Display name</Label>
        <Input
          id="profile-display-name"
          name="displayName"
          type="text"
          defaultValue={displayName}
          required
          maxLength={80}
          disabled={isPending}
          aria-invalid={Boolean(state.fieldErrors?.displayName)}
          aria-describedby={state.fieldErrors?.displayName ? "profile-name-error" : undefined}
        />
        {state.fieldErrors?.displayName ? (
          <p id="profile-name-error" className="text-xs text-[var(--destructive)]">
            {state.fieldErrors.displayName}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-avatar-url">Avatar URL (optional)</Label>
        <Input
          id="profile-avatar-url"
          name="avatarUrl"
          type="url"
          defaultValue={avatarUrl ?? ""}
          placeholder="https://example.com/avatar.png"
          disabled={isPending}
          aria-invalid={Boolean(state.fieldErrors?.avatarUrl)}
          aria-describedby="profile-avatar-help"
        />
        <p id="profile-avatar-help" className="text-xs text-[var(--muted-foreground)]">
          Must use https:// or leave blank to use initials.
        </p>
        {state.fieldErrors?.avatarUrl ? (
          <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.avatarUrl}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-email">Account email (private)</Label>
        <Input
          id="profile-email"
          type="email"
          value={email ?? ""}
          readOnly
          disabled
          aria-describedby="profile-email-help"
        />
        <p id="profile-email-help" className="text-xs text-[var(--muted-foreground)]">
          Managed by Supabase Auth. Your email is not stored in public profiles or shared with
          teammates.
        </p>
      </div>

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Saving…
            </>
          ) : (
            "Save profile"
          )}
        </Button>
      </div>
    </form>
  );
}
