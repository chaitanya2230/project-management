"use client";

import * as React from "react";
import { AlertCircle, Ban, Check, CheckCircle2, Copy, Link2, Loader2 } from "lucide-react";
import {
  createInviteAction,
  revokeInviteAction,
  type InviteFormState,
} from "@/features/invites/actions";
import { EmptyState } from "@/components/shared/empty-state";
import { RoleBadge } from "@/components/shared/role-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { canRevokeInvite, getAllowedInviteRoles } from "@/lib/auth/permissions";
import type { WorkspaceInvitePublicRow } from "@/types/database";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: InviteFormState = { status: "idle" };

function getInviteStatusLabel(invite: WorkspaceInvitePublicRow): {
  label: string;
  variant: "success" | "secondary" | "warning" | "destructive";
} {
  if (invite.revoked_at) return { label: "Revoked", variant: "destructive" };
  if (invite.use_count >= invite.max_uses) return { label: "Used", variant: "secondary" };
  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return { label: "Expired", variant: "warning" };
  }
  return { label: "Active", variant: "success" };
}

interface InviteManagerProps {
  workspaceId: string;
  actorRole: WorkspaceRole;
  invites: WorkspaceInvitePublicRow[];
}

export function InviteManager({ workspaceId, actorRole, invites }: InviteManagerProps) {
  const allowedRoles = getAllowedInviteRoles(actorRole);
  const [createState, createAction, createPending] = React.useActionState(
    createInviteAction,
    INITIAL_STATE,
  );
  const [revokeState, revokeAction, revokePending] = React.useActionState(
    revokeInviteAction,
    INITIAL_STATE,
  );
  const [copied, setCopied] = React.useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = React.useState<string | null>(null);

  if (allowedRoles.length === 0) {
    return null;
  }

  const handleCopy = async () => {
    if (!createState.generatedLink) return;
    try {
      await navigator.clipboard.writeText(createState.generatedLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <form
        action={createAction}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"
      >
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="invite-role-select"
            className="text-xs font-medium text-[var(--foreground-secondary)]"
          >
            Role for invited teammate
          </label>
          <Select
            id="invite-role-select"
            name="role"
            defaultValue="member"
            disabled={createPending}
            wrapperClassName="w-40"
          >
            {allowedRoles.map((r) => (
              <option key={r} value={r}>
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </option>
            ))}
          </Select>
        </div>

        <Button type="submit" disabled={createPending}>
          {createPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Generating…
            </>
          ) : (
            <>
              <Link2 className="h-4 w-4" aria-hidden="true" />
              Create invite link
            </>
          )}
        </Button>
      </form>

      {createState.status === "error" && createState.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{createState.message}</span>
        </Alert>
      ) : null}

      {revokeState.status === "error" && revokeState.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{revokeState.message}</span>
        </Alert>
      ) : null}

      {revokeState.status === "success" && revokeState.message ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{revokeState.message}</span>
        </Alert>
      ) : null}

      {createState.status === "success" && createState.generatedLink ? (
        <Alert variant="warning" role="status" className="flex-col gap-3 p-4">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">
              Copy this single-use link now — it expires in 7 days and will not be shown again.
            </span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2">
            <Input
              type="text"
              readOnly
              value={createState.generatedLink}
              aria-label="Generated invite link"
              className="min-w-0 flex-1 bg-[var(--surface)] font-mono text-xs"
            />
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy link
                </>
              )}
            </Button>
          </div>
        </Alert>
      ) : null}

      {invites.length === 0 ? (
        <EmptyState
          compact
          icon={<Link2 className="h-4 w-4" aria-hidden="true" />}
          title="No invitations created yet"
          description="Generate a single-use link above to invite a teammate."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase">
              <tr>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {invites.map((invite) => {
                const status = getInviteStatusLabel(invite);
                const revokable =
                  status.label === "Active" && canRevokeInvite(actorRole, invite.role);

                return (
                  <tr
                    key={invite.id}
                    className="transition-colors hover:bg-[var(--surface-subtle)]/70"
                  >
                    <td className="px-4 py-3">
                      <RoleBadge role={invite.role} />
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--muted-foreground)]">
                      {new Date(invite.expires_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {revokable ? (
                        confirmRevokeId === invite.id ? (
                          <form
                            action={revokeAction}
                            onSubmit={() => setConfirmRevokeId(null)}
                            className="inline-flex items-center gap-2"
                          >
                            <input type="hidden" name="workspaceId" value={workspaceId} />
                            <input type="hidden" name="inviteId" value={invite.id} />
                            <Button
                              type="submit"
                              variant="destructive"
                              size="sm"
                              disabled={revokePending}
                            >
                              {revokePending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : null}
                              Confirm revoke
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmRevokeId(null)}
                            >
                              Cancel
                            </Button>
                          </form>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmRevokeId(invite.id)}
                            className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            Revoke
                          </Button>
                        )
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
