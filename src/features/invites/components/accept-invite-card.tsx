"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, Building2, CalendarDays, CheckCircle2, Loader2 } from "lucide-react";
import { acceptInviteAction, type InviteFormState } from "@/features/invites/actions";
import type { InvitePreviewResult } from "@/features/invites/queries";
import { RoleBadge } from "@/components/shared/role-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WORKSPACE_ROLES } from "@/lib/constants";
import type { WorkspaceRole } from "@/types/domain";

function isWorkspaceRole(value: string): value is WorkspaceRole {
  return (WORKSPACE_ROLES as readonly string[]).includes(value);
}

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

      <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary)]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium tracking-wide text-[var(--muted-foreground)] uppercase">
              Workspace
            </p>
            <p className="truncate text-base font-semibold text-[var(--foreground)]">
              {preview.workspaceName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--muted-foreground)]">Invited role:</span>
            {preview.invitedRole ? (
              isWorkspaceRole(preview.invitedRole) ? (
                <RoleBadge role={preview.invitedRole} />
              ) : (
                <Badge className="capitalize">{preview.invitedRole}</Badge>
              )
            ) : null}
          </div>
          {preview.expiresAt ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
              <CalendarDays className="h-3 w-3" aria-hidden="true" />
              Expires {new Date(preview.expiresAt).toLocaleDateString()}
            </span>
          ) : null}
        </div>
      </div>

      <Button type="submit" size="lg" disabled={isPending} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Joining workspace…
          </>
        ) : (
          "Accept invitation & join"
        )}
      </Button>
      <p className="text-center text-xs text-[var(--muted-foreground)]">
        This link is single-use and grants access only to this workspace.
      </p>
    </form>
  );
}
