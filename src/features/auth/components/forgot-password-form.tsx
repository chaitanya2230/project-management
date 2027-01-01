"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { forgotPasswordAction, type AuthFormState } from "@/features/auth/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: AuthFormState = { status: "idle" };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ForgotPasswordFormProps {
  initialNotice?: string | null;
}

export function ForgotPasswordForm({ initialNotice }: ForgotPasswordFormProps) {
  const [state, formAction, isPending] = React.useActionState(forgotPasswordAction, INITIAL_STATE);
  const [clientError, setClientError] = React.useState<string | null>(null);

  const emailError = clientError ?? state.fieldErrors?.email;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isPending) {
      event.preventDefault();
      return;
    }
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!email) {
      event.preventDefault();
      setClientError("Email is required.");
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      event.preventDefault();
      setClientError("Enter a valid email address.");
      return;
    }
    setClientError(null);
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isPending}
      className="flex flex-col gap-4"
    >
      {initialNotice ? (
        <Alert variant="warning" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{initialNotice}</span>
        </Alert>
      ) : null}

      {state.status === "error" && state.message && !clientError ? (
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
        <Label
          htmlFor="forgot-email"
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
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isPending}
            placeholder="you@company.com"
            onChange={() => {
              if (clientError) setClientError(null);
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "forgot-email-error" : undefined}
            className="h-10 rounded-xl border-slate-200 bg-white pl-9.5 text-slate-950 placeholder:text-slate-400 hover:border-violet-300 focus-visible:border-violet-500 focus-visible:ring-violet-500/20 dark:border-violet-900/60 dark:bg-[#0e0b1a] dark:text-slate-50 dark:placeholder:text-slate-500 dark:hover:border-violet-700 dark:focus-visible:border-violet-400"
          />
        </div>
        {emailError ? (
          <p id="forgot-email-error" className="text-xs text-[var(--destructive)]">
            {emailError}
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
            Sending link…
          </>
        ) : (
          "Send recovery link"
        )}
      </Button>
    </form>
  );
}
