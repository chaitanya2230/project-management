"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2, Mail } from "lucide-react";
import { loginAction, type AuthFormState } from "@/features/auth/actions";
import { PasswordInput } from "@/features/auth/components/password-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: AuthFormState = { status: "idle" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LoginFormProps {
  nextPath?: string;
  initialNotice?: string | null;
}

export function LoginForm({ nextPath, initialNotice }: LoginFormProps) {
  const [state, formAction, isPending] = React.useActionState(loginAction, INITIAL_STATE);
  const [clientErrors, setClientErrors] = React.useState<Record<string, string>>({});

  const emailError = clientErrors.email ?? state.fieldErrors?.email;
  const passwordError = clientErrors.password ?? state.fieldErrors?.password;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isPending) {
      event.preventDefault();
      return;
    }
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const nextErrors: Record<string, string> = {};

    if (!email) {
      nextErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password) {
      nextErrors.password = "Password is required.";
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
          htmlFor="login-email"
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
            id="login-email"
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
            aria-describedby={emailError ? "login-email-error" : undefined}
            className="h-10 rounded-xl border-slate-200 bg-white pl-9.5 text-slate-950 placeholder:text-slate-400 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:ring-violet-500/20 dark:border-violet-900/60 dark:bg-[#0e0b1a] dark:text-slate-50 dark:placeholder:text-slate-500 dark:hover:border-violet-700 dark:focus-visible:border-violet-400"
          />
        </div>
        {emailError ? (
          <p id="login-email-error" className="text-xs text-[var(--destructive)]">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="login-password"
            className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
          >
            Password
          </Label>
          <Link
            href="/forgot-password"
            className="rounded-xs text-xs font-medium text-violet-600 hover:text-violet-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-400 dark:hover:text-violet-300"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="login-password"
          name="password"
          autoComplete="current-password"
          required
          disabled={isPending}
          placeholder="Enter your password"
          onChange={() => {
            if (clientErrors.password) {
              setClientErrors((prev) => ({ ...prev, password: "" }));
            }
          }}
          aria-invalid={Boolean(passwordError)}
          aria-describedby={passwordError ? "login-password-error" : undefined}
        />
        {passwordError ? (
          <p id="login-password-error" className="text-xs text-[var(--destructive)]">
            {passwordError}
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
            Signing in…
          </>
        ) : (
          <>
            Sign in
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
