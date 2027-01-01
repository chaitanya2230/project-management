"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, LogOut, ShieldAlert, UserMinus } from "lucide-react";
import {
  removeMemberAction,
  transferOwnershipAction,
  updateMemberRoleAction,
  type WorkspaceFormState,
} from "@/features/workspaces/actions";
import type { WorkspaceMemberDirectoryItem } from "@/features/workspaces/queries";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/task-indicators";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { canRemoveMember, canTransferOwnership, getAssignableRoles } from "@/lib/auth/permissions";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: WorkspaceFormState = { status: "idle" };

interface MemberManagementProps {
  workspaceId: string;
  actorRole: WorkspaceRole;
  members: WorkspaceMemberDirectoryItem[];
}

export function MemberManagement({ workspaceId, actorRole, members }: MemberManagementProps) {
  const [roleState, roleAction, rolePending] = React.useActionState(
    updateMemberRoleAction,
    INITIAL_STATE,
  );
  const [removeState, removeAction, removePending] = React.useActionState(
    removeMemberAction,
    INITIAL_STATE,
  );
  const [transferState, transferAction, transferPending] = React.useActionState(
    transferOwnershipAction,
    INITIAL_STATE,
  );
  const [confirmRemoveId, setConfirmRemoveId] = React.useState<string | null>(null);
  const [confirmTransferId, setConfirmTransferId] = React.useState<string>("");

  const ownerCount = members.filter((m) => m.role === "owner").length;
  const transferCandidates = members.filter((m) => !m.isSelf);
  const activeFeedback =
    [roleState, removeState, transferState].find((s) => s.status !== "idle") ?? null;

  return (
    <div className="flex flex-col gap-5">
      {activeFeedback?.status === "error" && activeFeedback.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{activeFeedback.message}</span>
        </Alert>
      ) : null}
      {activeFeedback?.status === "success" && activeFeedback.message ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{activeFeedback.message}</span>
        </Alert>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full min-w-[540px] border-collapse text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-left text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {members.map((member) => {
              const assignable = getAssignableRoles(actorRole, member.role, member.isSelf);
              const removable = canRemoveMember({
                actorRole,
                targetRole: member.role,
                isSelf: member.isSelf,
                ownerCount,
              });
              const isLastOwner = member.role === "owner" && ownerCount <= 1;

              return (
                <tr
                  key={member.userId}
                  className="transition-colors hover:bg-[var(--surface-subtle)]/70"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar name={member.displayName} size="md" className="h-8 w-8" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--foreground)]">
                          {member.displayName}
                          {member.isSelf ? (
                            <span className="ml-1.5 rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted-foreground)]">
                              You
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {assignable.length > 0 && !isLastOwner ? (
                      <form action={roleAction} className="flex items-center gap-2">
                        <input type="hidden" name="workspaceId" value={workspaceId} />
                        <input type="hidden" name="userId" value={member.userId} />
                        <Select
                          name="role"
                          defaultValue={member.role}
                          disabled={rolePending}
                          aria-label={`Change role for ${member.displayName}`}
                          wrapperClassName="w-fit"
                          className="h-8 min-w-[104px] rounded-md pr-7 pl-2.5 text-xs font-medium"
                        >
                          {assignable.map((r) => (
                            <option key={r} value={r}>
                              {r.charAt(0).toUpperCase() + r.slice(1)}
                            </option>
                          ))}
                        </Select>
                        <Button type="submit" variant="outline" size="sm" disabled={rolePending}>
                          Update
                        </Button>
                      </form>
                    ) : (
                      <RoleBadge role={member.role} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {removable ? (
                      confirmRemoveId === member.userId ? (
                        <form
                          action={removeAction}
                          onSubmit={() => setConfirmRemoveId(null)}
                          className="inline-flex items-center gap-2"
                        >
                          <input type="hidden" name="workspaceId" value={workspaceId} />
                          <input type="hidden" name="userId" value={member.userId} />
                          <Button
                            type="submit"
                            variant="destructive"
                            size="sm"
                            disabled={removePending}
                          >
                            {removePending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : null}
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmRemoveId(null)}
                          >
                            Cancel
                          </Button>
                        </form>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmRemoveId(member.userId)}
                          className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
                        >
                          {member.isSelf ? (
                            <>
                              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                              Leave
                            </>
                          ) : (
                            <>
                              <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                              Remove
                            </>
                          )}
                        </Button>
                      )
                    ) : isLastOwner && member.isSelf ? (
                      <span className="text-xs text-[var(--muted-foreground)]">Last owner</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canTransferOwnership(actorRole) && transferCandidates.length > 0 ? (
        <div className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-subtle)]/50 p-4">
          <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-[var(--foreground)]">
            <ShieldAlert className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
            Transfer workspace ownership
          </div>
          <p className="mb-3.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
            Promotes the selected member to Owner and changes your role to Admin atomically.
          </p>
          <form action={transferAction} className="flex flex-wrap items-center gap-2.5">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <Select
              name="newOwnerId"
              aria-label="Select new workspace owner"
              value={confirmTransferId}
              onChange={(e) => setConfirmTransferId(e.target.value)}
              disabled={transferPending}
              wrapperClassName="w-full sm:w-64"
            >
              <option value="">Select a member…</option>
              {transferCandidates.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName} ({m.role})
                </option>
              ))}
            </Select>
            <Button
              type="submit"
              variant="outline"
              disabled={!confirmTransferId || transferPending}
            >
              {transferPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              Transfer ownership
            </Button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
