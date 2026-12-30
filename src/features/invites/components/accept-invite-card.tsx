"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { acceptInviteAction, type InviteFormState } from "@/features/invites/actions";
import type { InvitePreviewResult } from "@/features/invites/queries";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: InviteFormState = { status: "idle" };

interface AcceptInviteCardProps {
  rawToken: string;
  preview: InvitePreviewResult;
}

const STATUS_COPY: Record<Exclude<InvitePreviewResult["status"], "valid">, string> = {
  invalid: "This invitation link is invalid or does not exist.",
  expired: "This invitation link has expired. Ask an owner or admin for a fresh link.",
  used: "This single-use invitation link has already been used.",
  revoked: "This invitation link has been revoked by a workspace owner or admin.",
  already_member: "You are already a member of this workspace. Your current role is unchanged.",
};

export function AcceptInviteCard({ rawToken, preview }: AcceptInviteCardProps) {
  const [state, formAction, isPending] = React.useActionState(acceptInviteAction, INITIAL_STATE);

  if (preview.status !== "valid") {
    const isAlready = preview.status === "already_member";
    return (
      <div className="flex flex-col gap-4">
        <Alert variant={isAlready ? "success" : "destructive"} role="alert">
          {isAlready ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{STATUS_COPY[preview.status]}</span>
        </Alert>
        <Button asChild variant="outline" className="w-full">
          <Link href="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={rawToken} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
        <p className="text-xs text-[var(--muted-foreground)]">Workspace</p>
        <p className="mt-0.5 text-base font-semibold text-[var(--foreground)]">
          {preview.workspaceName}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-[var(--muted-foreground)]">Invited role:</span>
          <Badge className="capitalize">{preview.invitedRole}</Badge>
        </div>
        {preview.expiresAt ? (
          <p className="mt-2 text-xs text-[var(--muted-foreground)]">
            Expires on {new Date(preview.expiresAt).toLocaleDateString()}. Single-use link.
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Joining workspace…
          </>
        ) : (
          "Accept invitation & join"
        )}
      </Button>
    </form>
  );
}
