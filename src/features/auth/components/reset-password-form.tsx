"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { resetPasswordAction, type AuthFormState } from "@/features/auth/actions";
import { PasswordInput } from "@/features/auth/components/password-input";
import { getPasswordStrength } from "@/features/auth/password-strength";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const INITIAL_STATE: AuthFormState = { status: "idle" };

export function ResetPasswordForm() {
  const [state, formAction, isPending] = React.useActionState(resetPasswordAction, INITIAL_STATE);
  const [password, setPassword] = React.useState("");
  const [clientErrors, setClientErrors] = React.useState<Record<string, string>>({});
  const strength = getPasswordStrength(password);

  const passwordError = clientErrors.password ?? state.fieldErrors?.password;
  const confirmPasswordError = clientErrors.confirmPassword ?? state.fieldErrors?.confirmPassword;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isPending) {
      event.preventDefault();
      return;
    }
    const formData = new FormData(event.currentTarget);
    const pwd = String(formData.get("password") ?? "");
    const confirmPwd = String(formData.get("confirmPassword") ?? "");
    const nextErrors: Record<string, string> = {};

    if (pwd.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    } else if (!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
      nextErrors.password = "Password must include at least one letter and one number.";
    }
    if (!confirmPwd) {
      nextErrors.confirmPassword = "Please confirm your new password.";
    } else if (pwd !== confirmPwd) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      event.preventDefault();
      setClientErrors(nextErrors);
      return;
    }
    setClientErrors({});
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isPending}
      className="flex flex-col gap-4"
    >
      {state.status === "error" && state.message && Object.keys(clientErrors).length === 0 ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label
          htmlFor="reset-password"
          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          New password
        </Label>
        <PasswordInput
          id="reset-password"
          name="password"
          autoComplete="new-password"
          required
          disabled={isPending}
          placeholder="Create a new password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (clientErrors.password) {
              setClientErrors((prev) => ({ ...prev, password: "" }));
            }
          }}
          aria-invalid={Boolean(passwordError)}
          aria-describedby="reset-password-help"
        />
        <div id="reset-password-help" className="flex flex-col gap-1.5 pt-0.5">
          <div className="flex gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors duration-200",
                  strength.score >= level
                    ? strength.score <= 1
                      ? "bg-red-500"
                      : strength.score === 2
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    : "bg-violet-100 dark:bg-violet-950",
                )}
              />
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
            {password ? `Strength: ${strength.label}. ` : ""}Use at least 8 characters with letters
            and numbers.
          </p>
        </div>
        {passwordError ? (
          <p className="text-xs text-[var(--destructive)]">{passwordError}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label
          htmlFor="reset-confirm-password"
          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Confirm new password
        </Label>
        <PasswordInput
          id="reset-confirm-password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          disabled={isPending}
          placeholder="Re-enter your new password"
          showLabel="Show confirm new password"
          hideLabel="Hide confirm new password"
          onChange={() => {
            if (clientErrors.confirmPassword) {
              setClientErrors((prev) => ({ ...prev, confirmPassword: "" }));
            }
          }}
          aria-invalid={Boolean(confirmPasswordError)}
          aria-describedby={confirmPasswordError ? "reset-confirm-password-error" : undefined}
        />
        {confirmPasswordError ? (
          <p id="reset-confirm-password-error" className="text-xs text-[var(--destructive)]">
            {confirmPasswordError}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={isPending}
        className="mt-2 h-11 w-full rounded-xl bg-violet-600 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 focus-visible:ring-violet-600 dark:bg-violet-500 dark:hover:bg-violet-400"
      >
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
