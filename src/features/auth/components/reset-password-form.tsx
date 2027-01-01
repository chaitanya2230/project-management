"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { resetPasswordAction, type AuthFormState } from "@/features/auth/actions";
import { getPasswordStrength } from "@/features/auth/password-strength";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const INITIAL_STATE: AuthFormState = { status: "idle" };

export function ResetPasswordForm() {
  const [state, formAction, isPending] = React.useActionState(resetPasswordAction, INITIAL_STATE);
  const [password, setPassword] = React.useState("");
  const strength = getPasswordStrength(password);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.status === "error" && state.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="reset-password">New password</Label>
        <Input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          disabled={isPending}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby="reset-password-help"
        />
        <div id="reset-password-help" className="flex flex-col gap-1.5 pt-0.5">
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors",
                  strength.score >= level
                    ? strength.score <= 1
                      ? "bg-[var(--destructive)]"
                      : strength.score === 2
                        ? "bg-[var(--warning)]"
                        : "bg-[var(--success)]"
                    : "bg-[var(--border)]",
                )}
              />
            ))}
          </div>
          <p className="text-xs text-[var(--muted-foreground)]" aria-live="polite">
            {password ? `Strength: ${strength.label}. ` : ""}Use at least 8 characters with letters
            and numbers.
          </p>
        </div>
        {state.fieldErrors?.password ? (
          <p className="text-xs text-[var(--destructive)]">{state.fieldErrors.password}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="reset-confirm-password">Confirm new password</Label>
        <Input
          id="reset-confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          disabled={isPending}
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          aria-describedby={
            state.fieldErrors?.confirmPassword ? "reset-confirm-password-error" : undefined
          }
        />
        {state.fieldErrors?.confirmPassword ? (
          <p id="reset-confirm-password-error" className="text-xs text-[var(--destructive)]">
            {state.fieldErrors.confirmPassword}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={isPending} className="mt-1 w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Updating password…
          </>
        ) : (
          "Update password"
        )}
      </Button>
    </form>
  );
}
