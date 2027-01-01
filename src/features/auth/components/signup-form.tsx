"use client";

import * as React from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail, User } from "lucide-react";
import { signupAction, type AuthFormState } from "@/features/auth/actions";
import { PasswordInput } from "@/features/auth/components/password-input";
import { getPasswordStrength } from "@/features/auth/password-strength";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const INITIAL_STATE: AuthFormState = { status: "idle" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SignupFormProps {
  nextPath?: string;
  initialNotice?: string | null;
}

export function SignupForm({ nextPath, initialNotice }: SignupFormProps) {
  const [state, formAction, isPending] = React.useActionState(signupAction, INITIAL_STATE);
  const [password, setPassword] = React.useState("");
  const [clientErrors, setClientErrors] = React.useState<Record<string, string>>({});
  const strength = getPasswordStrength(password);

  const displayNameError = clientErrors.displayName ?? state.fieldErrors?.displayName;
  const emailError = clientErrors.email ?? state.fieldErrors?.email;
  const passwordError = clientErrors.password ?? state.fieldErrors?.password;
  const confirmPasswordError = clientErrors.confirmPassword ?? state.fieldErrors?.confirmPassword;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isPending) {
      event.preventDefault();
      return;
    }
    const formData = new FormData(event.currentTarget);
    const displayName = String(formData.get("displayName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const pwd = String(formData.get("password") ?? "");
    const confirmPwd = String(formData.get("confirmPassword") ?? "");
    const nextErrors: Record<string, string> = {};

    if (!displayName) {
      nextErrors.displayName = "Display name is required.";
    }
    if (!email) {
      nextErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (pwd.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    } else if (!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
      nextErrors.password = "Password must include at least one letter and one number.";
    }
    if (!confirmPwd) {
      nextErrors.confirmPassword = "Please confirm your password.";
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

  if (state.status === "success" && state.message) {
    return (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <p className="text-base font-semibold text-slate-950 dark:text-white">Check your email</p>
          <p role="status" className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {state.message}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isPending}
      className="flex flex-col gap-4"
    >
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {initialNotice ? (
        <Alert variant="warning" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{initialNotice}</span>
        </Alert>
      ) : null}

      {state.status === "error" && state.message && Object.keys(clientErrors).length === 0 ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label
          htmlFor="signup-display-name"
          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Display name
        </Label>
        <div className="relative flex items-center">
          <User
            className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <Input
            id="signup-display-name"
            name="displayName"
            type="text"
            autoComplete="name"
            required
            maxLength={80}
            disabled={isPending}
            placeholder="Alex Rivera"
            onChange={() => {
              if (clientErrors.displayName) {
                setClientErrors((prev) => ({ ...prev, displayName: "" }));
              }
            }}
            aria-invalid={Boolean(displayNameError)}
            aria-describedby={displayNameError ? "signup-name-error" : undefined}
            className="h-10 rounded-xl border-slate-200 bg-white pl-9.5 text-slate-950 placeholder:text-slate-400 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:ring-violet-500/20 dark:border-violet-900/60 dark:bg-[#0e0b1a] dark:text-slate-50 dark:placeholder:text-slate-500 dark:hover:border-violet-700 dark:focus-visible:border-violet-400"
          />
        </div>
        {displayNameError ? (
          <p id="signup-name-error" className="text-xs text-[var(--destructive)]">
            {displayNameError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label
          htmlFor="signup-email"
          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Email
        </Label>
        <div className="relative flex items-center">
          <Mail
            className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isPending}
            placeholder="you@company.com"
            onChange={() => {
              if (clientErrors.email) {
                setClientErrors((prev) => ({ ...prev, email: "" }));
              }
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "signup-email-error" : undefined}
            className="h-10 rounded-xl border-slate-200 bg-white pl-9.5 text-slate-950 placeholder:text-slate-400 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:ring-violet-500/20 dark:border-violet-900/60 dark:bg-[#0e0b1a] dark:text-slate-50 dark:placeholder:text-slate-500 dark:hover:border-violet-700 dark:focus-visible:border-violet-400"
          />
        </div>
        {emailError ? (
          <p id="signup-email-error" className="text-xs text-[var(--destructive)]">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label
          htmlFor="signup-password"
          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Password
        </Label>
        <PasswordInput
          id="signup-password"
          name="password"
          autoComplete="new-password"
          required
          disabled={isPending}
          placeholder="Create a strong password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (clientErrors.password) {
              setClientErrors((prev) => ({ ...prev, password: "" }));
            }
          }}
          aria-invalid={Boolean(passwordError)}
          aria-describedby="signup-password-help"
        />
        <div id="signup-password-help" className="flex flex-col gap-1.5 pt-0.5">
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
          htmlFor="signup-confirm-password"
          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          Confirm password
        </Label>
        <PasswordInput
          id="signup-confirm-password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          disabled={isPending}
          placeholder="Re-enter your password"
          showLabel="Show confirm password"
          hideLabel="Hide confirm password"
          onChange={() => {
            if (clientErrors.confirmPassword) {
              setClientErrors((prev) => ({ ...prev, confirmPassword: "" }));
            }
          }}
          aria-invalid={Boolean(confirmPasswordError)}
          aria-describedby={confirmPasswordError ? "signup-confirm-password-error" : undefined}
        />
        {confirmPasswordError ? (
          <p id="signup-confirm-password-error" className="text-xs text-[var(--destructive)]">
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
            Creating account…
          </>
        ) : (
          <>
            Create account
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
