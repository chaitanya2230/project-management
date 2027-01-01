"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Pencil,
  Pin,
  PinOff,
  Send,
  Trash2,
} from "lucide-react";
import {
  createDiscussionReplyAction,
  deleteDiscussionAction,
  deleteDiscussionReplyAction,
  moveDiscussionListAction,
  toggleDiscussionPinAction,
  updateDiscussionAction,
  updateDiscussionReplyAction,
  type DiscussionActionState,
} from "@/features/discussions/actions";
import { SafeFormattedText } from "@/features/discussions/components/safe-formatted-text";
import type {
  DiscussionDetailData,
  DiscussionListItem,
  DiscussionReplyItem,
} from "@/features/discussions/queries";
import {
  canDeleteDiscussion,
  canDeleteDiscussionReply,
  canEditDiscussion,
  canEditDiscussionReply,
  canReplyDiscussion,
} from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: DiscussionActionState = { status: "idle" };

interface DiscussionDetailViewProps {
  workspaceId: string;
  projectId: string;
  projectArchived: boolean;
  currentUserId: string;
  userRole: WorkspaceRole;
  detail: DiscussionDetailData;
  lists: DiscussionListItem[];
  members: { userId: string; displayName: string }[];
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DiscussionDetailView({
  workspaceId,
  projectId,
  projectArchived,
  currentUserId,
  userRole,
  detail,
  lists,
  members,
}: DiscussionDetailViewProps) {
  const router = useRouter();
  const {
    discussion,
    replies,
    participantIds,
    participants,
    participantsLoadFailed = false,
    repliesLoadFailed = false,
  } = detail;

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [editingReply, setEditingReply] = React.useState<DiscussionReplyItem | null>(null);
  const [deletingReplyId, setDeletingReplyId] = React.useState<string | null>(null);
  const [replyBody, setReplyBody] = React.useState("");

  const [editPrivate, setEditPrivate] = React.useState(discussion.isPrivate);
  const [editParticipants, setEditParticipants] = React.useState<string[]>(participantIds);
  const [moveListKey, setMoveListKey] = React.useState(0);

  React.useEffect(() => {
    if (editOpen) {
      setEditPrivate(discussion.isPrivate);
      setEditParticipants(participantIds);
    }
  }, [discussion.isPrivate, editOpen, participantIds]);

  const [editState, editAction, editPending] = React.useActionState(
    updateDiscussionAction,
    INITIAL_STATE,
  );
  const [pinState, pinAction, pinPending] = React.useActionState(
    toggleDiscussionPinAction,
    INITIAL_STATE,
  );
  const [moveState, moveAction, movePending] = React.useActionState(
    moveDiscussionListAction,
    INITIAL_STATE,
  );
  const [deleteState, deleteAction, deletePending] = React.useActionState(
    deleteDiscussionAction,
    INITIAL_STATE,
  );
  const [replyState, replyAction, replyPending] = React.useActionState(
    createDiscussionReplyAction,
    INITIAL_STATE,
  );
  const [editReplyState, editReplyAction, editReplyPending] = React.useActionState(
    updateDiscussionReplyAction,
    INITIAL_STATE,
  );
  const [deleteReplyState, deleteReplyAction, deleteReplyPending] = React.useActionState(
    deleteDiscussionReplyAction,
    INITIAL_STATE,
  );

  React.useEffect(() => {
    if (editState.status === "success") {
      setEditOpen(false);
      router.refresh();
    }
  }, [editState.status, router]);

  React.useEffect(() => {
    if (replyState.status === "success") {
      setReplyBody("");
      router.refresh();
    }
  }, [replyState.status, router]);

  React.useEffect(() => {
    if (editReplyState.status === "success") {
      setEditingReply(null);
      router.refresh();
    }
  }, [editReplyState.status, router]);

  React.useEffect(() => {
    if (deleteReplyState.status === "success") {
      setDeletingReplyId(null);
      router.refresh();
    }
  }, [deleteReplyState.status, router]);

  React.useEffect(() => {
    if (pinState.status === "success" || moveState.status === "success") {
      router.refresh();
    } else if (moveState.status === "error") {
      setMoveListKey((k) => k + 1);
    }
  }, [moveState.status, pinState.status, router]);

  const allowEdit =
    !projectArchived &&
    canEditDiscussion({
      actorRole: userRole,
      actorUserId: currentUserId,
      authorId: discussion.authorId,
      isPrivate: discussion.isPrivate,
    });
  const allowDelete =
    !projectArchived &&
    canDeleteDiscussion({
      actorRole: userRole,
      actorUserId: currentUserId,
      authorId: discussion.authorId,
      isPrivate: discussion.isPrivate,
    });
  const allowReply = !projectArchived && canReplyDiscussion(userRole);
  const isAuthor = discussion.authorId === currentUserId;
  const activeLists = lists.filter((l) => !l.archivedAt);
  const otherMembers = members.filter((m) => m.userId !== currentUserId);

  const bannerFeedback =
    pinState.status === "error"
      ? pinState
      : moveState.status === "error"
        ? moveState
        : deleteState.status === "error"
          ? deleteState
          : null;

  return (
    <div className="flex flex-col gap-6">
      {bannerFeedback?.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerFeedback.message}</span>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {discussion.isPinned ? (
                  <Badge variant="default">
                    <Pin className="h-3 w-3" aria-hidden="true" />
                    Pinned
                  </Badge>
                ) : null}
                {discussion.isPrivate ? (
                  <Badge variant="warning">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Private
                  </Badge>
                ) : null}
                {discussion.listName ? (
                  <Badge variant="outline">{discussion.listName}</Badge>
                ) : null}
              </div>
              <CardTitle className="text-2xl">{discussion.title}</CardTitle>
              <p className="text-xs text-[var(--muted-foreground)]">
                Started by{" "}
                <strong className="text-[var(--foreground)]">{discussion.authorName}</strong> ·{" "}
                {formatDateTime(discussion.createdAt)}
                {discussion.updatedAt !== discussion.createdAt
                  ? ` · Edited ${formatDateTime(discussion.updatedAt)}`
                  : ""}
              </p>
            </div>

            {allowEdit || allowDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                {allowEdit ? (
                  <form action={pinAction}>
                    <input type="hidden" name="workspaceId" value={workspaceId} />
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="discussionId" value={discussion.id} />
                    <input
                      type="hidden"
                      name="isPinned"
                      value={discussion.isPinned ? "false" : "true"}
                    />
                    <Button type="submit" variant="outline" size="sm" disabled={pinPending}>
                      {discussion.isPinned ? (
                        <>
                          <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Unpin
                        </>
                      ) : (
                        <>
                          <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                          Pin
                        </>
                      )}
                    </Button>
                  </form>
                ) : null}

                {allowEdit && activeLists.length > 0 ? (
                  <form action={moveAction} className="flex items-center gap-1">
                    <input type="hidden" name="workspaceId" value={workspaceId} />
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="discussionId" value={discussion.id} />
                    <select
                      key={`${discussion.listId ?? "general"}-${moveListKey}`}
                      name="listId"
                      aria-label="Move discussion to list"
                      defaultValue={discussion.listId ?? ""}
                      onChange={(e) => e.currentTarget.form?.requestSubmit()}
                      disabled={movePending}
                      className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
                    >
                      <option value="">General</option>
                      {activeLists.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </form>
                ) : null}

                {allowEdit ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditOpen(true)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                ) : null}

                {allowDelete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Delete discussion"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--destructive)]" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          {discussion.isPrivate ? (
            participantsLoadFailed ? (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Could not load the private participant list. Privacy and participant settings are
                  temporarily locked to avoid overwriting access.
                </span>
              </Alert>
            ) : (
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
                Visible only to{" "}
                <strong className="text-[var(--foreground)]">{discussion.authorName}</strong>
                {participants.length > 0
                  ? `, ${participants.map((p) => p.displayName).join(", ")}`
                  : " (no other members added)"}
                .
              </div>
            )
          ) : null}
        </CardHeader>
        <CardContent className="border-t border-[var(--border)] pt-5">
          <SafeFormattedText text={discussion.body} />
        </CardContent>
      </Card>

      {/* Replies */}
      <section aria-label="Replies" className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-[var(--foreground)]">
          Replies ({replies.length})
        </h2>

        {repliesLoadFailed ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Could not load replies right now. Please refresh the page.</span>
          </Alert>
        ) : replies.length === 0 ? (
          <p className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted-foreground)]">
            No replies yet. Start the conversation below.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {replies.map((reply) => {
              const canEditThisReply =
                !projectArchived &&
                canEditDiscussionReply({
                  actorRole: userRole,
                  actorUserId: currentUserId,
                  authorId: reply.authorId,
                });
              const canDeleteThisReply =
                !projectArchived &&
                canDeleteDiscussionReply({
                  actorRole: userRole,
                  actorUserId: currentUserId,
                  authorId: reply.authorId,
                  discussionIsPrivate: discussion.isPrivate,
                });

              return (
                <Card key={reply.id}>
                  <CardContent className="flex flex-col gap-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[var(--muted-foreground)]">
                        <strong className="text-sm text-[var(--foreground)]">
                          {reply.authorName}
                        </strong>{" "}
                        · {formatDateTime(reply.createdAt)}
                        {reply.updatedAt !== reply.createdAt ? " · (edited)" : ""}
                      </p>
                      <div className="flex items-center gap-1">
                        {canEditThisReply ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label="Edit reply"
                            onClick={() => setEditingReply(reply)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        ) : null}
                        {canDeleteThisReply ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label="Delete reply"
                            onClick={() => setDeletingReplyId(reply.id)}
                          >
                            <Trash2
                              className="h-3.5 w-3.5 text-[var(--destructive)]"
                              aria-hidden="true"
                            />
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    <SafeFormattedText text={reply.body} />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {allowReply ? (
          <Card>
            <CardContent className="p-4">
              <form action={replyAction} noValidate className="flex flex-col gap-3">
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="discussionId" value={discussion.id} />

                {replyState.status === "error" && replyState.message ? (
                  <Alert variant="destructive" role="alert">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{replyState.message}</span>
                  </Alert>
                ) : null}
                {replyState.status === "success" && replyState.message ? (
                  <Alert variant="success" role="status">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{replyState.message}</span>
                  </Alert>
                ) : null}

                <Label htmlFor="reply-body">Add a reply</Label>
                <textarea
                  id="reply-body"
                  name="body"
                  rows={4}
                  maxLength={8000}
                  required
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  disabled={replyPending}
                  placeholder="Write a reply… Supports **bold**, *italic*, `code`, bullet lists, quotes, https:// links, and @mentions."
                  className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />

                {otherMembers.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                    <span>Mention:</span>
                    {otherMembers.slice(0, 8).map((m) => (
                      <button
                        key={m.userId}
                        type="button"
                        onClick={() =>
                          setReplyBody(
                            (prev) =>
                              `${prev}${prev && !prev.endsWith(" ") ? " " : ""}@${m.displayName} `,
                          )
                        }
                        className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] text-[var(--foreground)] hover:border-[var(--primary)]"
                      >
                        @{m.displayName}
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={replyPending || !replyBody.trim()}>
                    {replyPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Posting…
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Post reply
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </section>

      {/* Edit Discussion Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit discussion</DialogTitle>
            <DialogDescription>
              Update the title, content, list, or privacy settings.
            </DialogDescription>
          </DialogHeader>
          <form action={editAction} noValidate className="flex flex-col gap-4">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="discussionId" value={discussion.id} />
            {isAuthor && !participantsLoadFailed ? (
              <>
                <input type="hidden" name="isPrivate" value={editPrivate ? "true" : "false"} />
                {editParticipants.map((id) => (
                  <input key={id} type="hidden" name="participantIds" value={id} />
                ))}
              </>
            ) : null}

            {editState.status === "error" && editState.message ? (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{editState.message}</span>
              </Alert>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-disc-title">Title</Label>
              <Input
                id="edit-disc-title"
                name="title"
                defaultValue={discussion.title}
                required
                maxLength={200}
                disabled={editPending}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-disc-list">Category / List</Label>
              <select
                id="edit-disc-list"
                name="listId"
                defaultValue={discussion.listId ?? ""}
                disabled={editPending}
                className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)]"
              >
                <option value="">General</option>
                {activeLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-disc-body">Content</Label>
              <textarea
                id="edit-disc-body"
                name="body"
                rows={6}
                defaultValue={discussion.body}
                required
                maxLength={10000}
                disabled={editPending}
                className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
            </div>

            {isAuthor && !participantsLoadFailed ? (
              <>
                <label className="inline-flex items-center gap-2 text-sm text-[var(--foreground)]">
                  <input
                    type="checkbox"
                    checked={editPrivate}
                    onChange={(e) => setEditPrivate(e.target.checked)}
                  />
                  Private discussion
                </label>

                {editPrivate && otherMembers.length > 0 ? (
                  <div className="flex max-h-36 flex-col gap-1.5 overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs">
                    {otherMembers.map((m) => (
                      <label key={m.userId} className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editParticipants.includes(m.userId)}
                          onChange={() =>
                            setEditParticipants((prev) =>
                              prev.includes(m.userId)
                                ? prev.filter((id) => id !== m.userId)
                                : [...prev, m.userId],
                            )
                          }
                        />
                        <span>{m.displayName}</span>
                      </label>
                    ))}
                  </div>
                ) : null}
              </>
            ) : isAuthor ? (
              <p className="text-xs text-[var(--muted-foreground)]">
                Privacy and participants are locked until the participant list finishes loading.
              </p>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editPending}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Discussion Confirm */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete discussion?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{discussion.title}</strong> and all replies.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <form action={deleteAction}>
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="projectId" value={projectId} />
              <input type="hidden" name="discussionId" value={discussion.id} />
              <Button type="submit" variant="destructive" disabled={deletePending}>
                Delete discussion
              </Button>
            </form>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Reply Dialog */}
      <Dialog
        open={Boolean(editingReply)}
        onOpenChange={(open) => {
          if (!open) setEditingReply(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit reply</DialogTitle>
          </DialogHeader>
          {editingReply ? (
            <form action={editReplyAction} noValidate className="flex flex-col gap-4">
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="projectId" value={projectId} />
              <input type="hidden" name="discussionId" value={discussion.id} />
              <input type="hidden" name="replyId" value={editingReply.id} />
              {editReplyState.status === "error" && editReplyState.message ? (
                <Alert variant="destructive" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{editReplyState.message}</span>
                </Alert>
              ) : null}
              <textarea
                name="body"
                rows={5}
                required
                maxLength={8000}
                defaultValue={editingReply.body}
                className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingReply(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={editReplyPending}>
                  Save reply
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete Reply Confirm */}
      <Dialog
        open={Boolean(deletingReplyId)}
        onOpenChange={(open) => {
          if (!open) setDeletingReplyId(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete reply?</DialogTitle>
            <DialogDescription>This reply will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeletingReplyId(null)}>
              Cancel
            </Button>
            {deletingReplyId ? (
              <form action={deleteReplyAction}>
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="discussionId" value={discussion.id} />
                <input type="hidden" name="replyId" value={deletingReplyId} />
                <Button type="submit" variant="destructive" disabled={deleteReplyPending}>
                  Delete reply
                </Button>
              </form>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
