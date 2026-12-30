"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { forgotPasswordAction, type AuthFormState } from "@/features/auth/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: AuthFormState = { status: "idle" };

interface ForgotPasswordFormProps {
  initialNotice?: string | null;
}

export function ForgotPasswordForm({ initialNotice }: ForgotPasswordFormProps) {
  const [state, formAction, isPending] = React.useActionState(forgotPasswordAction, INITIAL_STATE);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {initialNotice ? (
        <Alert variant="warning" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{initialNotice}</span>
        </Alert>
      ) : null}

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
        <Label htmlFor="forgot-email">Email</Label>
        <Input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={isPending}
          placeholder="you@example.com"
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={state.fieldErrors?.email ? "forgot-email-error" : undefined}
        />
        {state.fieldErrors?.email ? (
          <p id="forgot-email-error" className="text-xs text-[var(--destructive)]">
            {state.fieldErrors.email}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={isPending} className="mt-1 w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sending link…
          </>
        ) : (
          "Send recovery link"
        )}
      </Button>
    </form>
  );
}
