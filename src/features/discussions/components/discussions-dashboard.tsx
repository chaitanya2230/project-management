"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Loader2,
  Lock,
  MessageSquareText,
  Pin,
  Plus,
  Search,
} from "lucide-react";
import {
  createDiscussionAction,
  createDiscussionListAction,
  setDiscussionListArchivedAction,
  type DiscussionActionState,
} from "@/features/discussions/actions";
import type { DiscussionListItem, DiscussionSummaryItem } from "@/features/discussions/queries";
import { getDiscussionSnippet } from "@/features/discussions/utils";
import { canCreateDiscussion } from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: DiscussionActionState = { status: "idle" };

type DiscSort = "activity_desc" | "created_desc" | "replies_desc" | "title_asc";
type DiscFilter = "all" | "pinned" | "private" | "unread";

interface DiscussionsDashboardProps {
  workspaceId: string;
  projectId: string;
  projectArchived: boolean;
  currentUserId: string;
  userRole: WorkspaceRole;
  lists: DiscussionListItem[];
  discussions: DiscussionSummaryItem[];
  members: { userId: string; displayName: string }[];
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function DiscussionsDashboard({
  workspaceId,
  projectId,
  projectArchived,
  currentUserId,
  userRole,
  lists,
  discussions,
  members,
}: DiscussionsDashboardProps) {
  const router = useRouter();
  const [selectedListId, setSelectedListId] = React.useState<string>("all");
  const [showArchivedLists, setShowArchivedLists] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<DiscSort>("activity_desc");
  const [filter, setFilter] = React.useState<DiscFilter>("all");

  const [newDiscOpen, setNewDiscOpen] = React.useState(false);
  const [newListOpen, setNewListOpen] = React.useState(false);
  const [isPrivate, setIsPrivate] = React.useState(false);
  const [selectedParticipants, setSelectedParticipants] = React.useState<string[]>([]);

  const [createDiscState, createDiscAction, createDiscPending] = React.useActionState(
    createDiscussionAction,
    INITIAL_STATE,
  );
  const [createListState, createListAction, createListPending] = React.useActionState(
    createDiscussionListAction,
    INITIAL_STATE,
  );
  const [archiveListState, archiveListAction, archiveListPending] = React.useActionState(
    setDiscussionListArchivedAction,
    INITIAL_STATE,
  );

  React.useEffect(() => {
    if (createListState.status === "success") {
      setNewListOpen(false);
      router.refresh();
    }
  }, [createListState.status, router]);

  React.useEffect(() => {
    if (archiveListState.status === "success") {
      router.refresh();
    }
  }, [archiveListState.status, router]);

  const allowCreate = canCreateDiscussion(userRole) && !projectArchived;
  const canPinPublic = userRole === "owner" || userRole === "admin";

  const activeLists = lists.filter((l) => !l.archivedAt);
  const archivedLists = lists.filter((l) => Boolean(l.archivedAt));
  const otherMembers = members.filter((m) => m.userId !== currentUserId);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = discussions.filter((d) => {
      if (selectedListId === "general" && d.listId !== null) return false;
      if (selectedListId !== "all" && selectedListId !== "general" && d.listId !== selectedListId) {
        return false;
      }
      if (filter === "pinned" && !d.isPinned) return false;
      if (filter === "private" && !d.isPrivate) return false;
      if (filter === "unread" && !d.isUnread) return false;
      if (q) {
        const hay = `${d.title} ${d.body} ${d.authorName} ${d.listName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      switch (sort) {
        case "created_desc":
          return b.createdAt.localeCompare(a.createdAt);
        case "replies_desc":
          return b.replyCount - a.replyCount;
        case "title_asc":
          return a.title.localeCompare(b.title);
        default:
          return b.lastActivityAt.localeCompare(a.lastActivityAt);
      }
    });
  }, [discussions, filter, search, selectedListId, sort]);

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {archiveListState.status === "error" && archiveListState.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{archiveListState.message}</span>
        </Alert>
      ) : null}
      {createListState.status === "success" && createListState.message ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{createListState.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            {discussions.length} {discussions.length === 1 ? "discussion" : "discussions"}
          </Badge>
          <Badge variant="default">{discussions.filter((d) => d.isUnread).length} unread</Badge>
        </div>

        {allowCreate ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setNewListOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New list
            </Button>
            <Button type="button" size="sm" onClick={() => setNewDiscOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New discussion
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        {/* Categories / Lists sidebar */}
        <aside aria-label="Discussion lists" className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setSelectedListId("all")}
            className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
              selectedListId === "all"
                ? "bg-[var(--primary-subtle)] text-[var(--primary)]"
                : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            <span>All discussions</span>
            <span className="text-xs">{discussions.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedListId("general")}
            className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
              selectedListId === "general"
                ? "bg-[var(--primary-subtle)] text-[var(--primary)]"
                : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            <span>General</span>
            <span className="text-xs">{discussions.filter((d) => d.listId === null).length}</span>
          </button>

          {activeLists.map((list) => {
            const count = discussions.filter((d) => d.listId === list.id).length;
            return (
              <div key={list.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedListId(list.id)}
                  className={`flex min-w-0 flex-1 items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                    selectedListId === list.id
                      ? "bg-[var(--primary-subtle)] text-[var(--primary)]"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span className="truncate">{list.name}</span>
                  <span className="text-xs">{count}</span>
                </button>
                {allowCreate ? (
                  <form action={archiveListAction}>
                    <input type="hidden" name="workspaceId" value={workspaceId} />
                    <input type="hidden" name="projectId" value={projectId} />
                    <input type="hidden" name="listId" value={list.id} />
                    <input type="hidden" name="archived" value="true" />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={archiveListPending}
                      aria-label={`Archive list ${list.name}`}
                      title="Archive list"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </form>
                ) : null}
              </div>
            );
          })}

          {archivedLists.length > 0 ? (
            <div className="mt-2 border-t border-[var(--border)] pt-2">
              <button
                type="button"
                onClick={() => setShowArchivedLists((v) => !v)}
                className="px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {showArchivedLists ? "Hide" : "Show"} archived lists ({archivedLists.length})
              </button>
              {showArchivedLists ? (
                <div className="mt-1 flex flex-col gap-1">
                  {archivedLists.map((list) => (
                    <div key={list.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedListId(list.id)}
                        className="flex min-w-0 flex-1 items-center justify-between rounded-md px-3 py-1.5 text-left text-xs text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]"
                      >
                        <span className="truncate">{list.name}</span>
                        <span>(archived)</span>
                      </button>
                      {allowCreate ? (
                        <form action={archiveListAction}>
                          <input type="hidden" name="workspaceId" value={workspaceId} />
                          <input type="hidden" name="projectId" value={projectId} />
                          <input type="hidden" name="listId" value={list.id} />
                          <input type="hidden" name="archived" value="false" />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={archiveListPending}
                            aria-label={`Restore list ${list.name}`}
                            title="Restore list"
                          >
                            <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>

        {/* Main discussions list */}
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--muted-foreground)]"
                aria-hidden="true"
              />
              <Input
                aria-label="Search discussions"
                placeholder="Search titles and content…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter discussions"
              value={filter}
              onChange={(e) => setFilter(e.target.value as DiscFilter)}
              className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <option value="all">Filter: All</option>
              <option value="pinned">Filter: Pinned</option>
              <option value="private">Filter: Private</option>
              <option value="unread">Filter: Unread</option>
            </select>

            <select
              aria-label="Sort discussions"
              value={sort}
              onChange={(e) => setSort(e.target.value as DiscSort)}
              className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <option value="activity_desc">Sort: Last activity</option>
              <option value="created_desc">Sort: Newest</option>
              <option value="replies_desc">Sort: Most replies</option>
              <option value="title_asc">Sort: Title (A–Z)</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <CardHeader className="items-center py-10 text-center">
                <MessageSquareText
                  className="mb-2 h-8 w-8 text-[var(--muted-foreground)]"
                  aria-hidden="true"
                />
                <CardTitle className="text-base">No discussions yet</CardTitle>
                <CardDescription>
                  {search || filter !== "all" || selectedListId !== "all"
                    ? "Try clearing your search or filters."
                    : allowCreate
                      ? "Start a conversation for announcements, decisions, or open questions."
                      : "Project discussions shared with you will appear here."}
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((d) => (
                <Link
                  key={d.id}
                  href={`/workspaces/${workspaceId}/projects/${projectId}/discussions/${d.id}`}
                  className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <Card className="transition-colors hover:border-[var(--primary)]/50 hover:bg-[var(--surface-muted)]/30">
                    <CardContent className="flex flex-col gap-2 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {d.isUnread ? (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]"
                              aria-label="Unread"
                              title="Unread"
                            />
                          ) : null}
                          <h2 className="truncate text-base font-semibold text-[var(--foreground)]">
                            {d.title}
                          </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {d.isPinned ? (
                            <Badge variant="default">
                              <Pin className="h-3 w-3" aria-hidden="true" />
                              Pinned
                            </Badge>
                          ) : null}
                          {d.isPrivate ? (
                            <Badge variant="warning">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Private
                            </Badge>
                          ) : null}
                          {d.listName ? <Badge variant="outline">{d.listName}</Badge> : null}
                        </div>
                      </div>

                      <p className="line-clamp-2 text-sm text-[var(--muted-foreground)]">
                        {getDiscussionSnippet(d.body)}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--muted-foreground)]">
                        <span>
                          By <strong className="text-[var(--foreground)]">{d.authorName}</strong> ·
                          Updated {formatDate(d.updatedAt)}
                        </span>
                        <span>
                          {d.replyCount} {d.replyCount === 1 ? "reply" : "replies"} · Active{" "}
                          {formatDate(d.lastActivityAt)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Discussion Dialog */}
      <Dialog
        open={newDiscOpen}
        onOpenChange={(open) => {
          setNewDiscOpen(open);
          if (!open) {
            setIsPrivate(false);
            setSelectedParticipants([]);
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>New discussion</DialogTitle>
            <DialogDescription>
              Keep project-wide conversations organized here (separate from task comments).
            </DialogDescription>
          </DialogHeader>
          <form action={createDiscAction} noValidate className="flex flex-col gap-4">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="isPrivate" value={isPrivate ? "true" : "false"} />
            {selectedParticipants.map((id) => (
              <input key={id} type="hidden" name="participantIds" value={id} />
            ))}

            {createDiscState.status === "error" && createDiscState.message ? (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{createDiscState.message}</span>
              </Alert>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="disc-title">Title</Label>
              <Input
                id="disc-title"
                name="title"
                required
                maxLength={200}
                placeholder="e.g. Q1 Release Architecture Decisions"
                disabled={createDiscPending}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="disc-list">Category / List</Label>
              <select
                id="disc-list"
                name="listId"
                defaultValue={
                  selectedListId !== "all" && selectedListId !== "general" ? selectedListId : ""
                }
                disabled={createDiscPending}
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
              <Label htmlFor="disc-body">Content</Label>
              <textarea
                id="disc-body"
                name="body"
                rows={5}
                required
                maxLength={10000}
                disabled={createDiscPending}
                placeholder="Supports **bold**, *italic*, `code`, bullet lists (- ), quotes (> ), https:// links, and @mentions."
                className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--foreground)]">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                />
                <Lock className="h-3.5 w-3.5 text-[var(--muted-foreground)]" aria-hidden="true" />
                Private discussion
              </label>

              {canPinPublic || isPrivate ? (
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" name="isPinned" value="true" />
                  <Pin className="h-3.5 w-3.5 text-[var(--muted-foreground)]" aria-hidden="true" />
                  Pin to top
                </label>
              ) : null}
            </div>

            {isPrivate ? (
              <div className="flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs">
                <p className="font-medium text-[var(--foreground)]">
                  Private access — visible only to you and selected workspace members (enforced in
                  PostgreSQL RLS):
                </p>
                {otherMembers.length === 0 ? (
                  <p className="text-[var(--muted-foreground)]">
                    No other members in this workspace yet. Only you will see this discussion.
                  </p>
                ) : (
                  <div className="flex max-h-36 flex-col gap-1.5 overflow-y-auto">
                    {otherMembers.map((m) => (
                      <label key={m.userId} className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedParticipants.includes(m.userId)}
                          onChange={() => toggleParticipant(m.userId)}
                        />
                        <span className="text-[var(--foreground)]">{m.displayName}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={createDiscPending}
                onClick={() => setNewDiscOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createDiscPending}>
                {createDiscPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Posting…
                  </>
                ) : (
                  "Create discussion"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Discussion List Dialog */}
      <Dialog open={newListOpen} onOpenChange={setNewListOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New discussion list</DialogTitle>
            <DialogDescription>Group related conversations into a category.</DialogDescription>
          </DialogHeader>
          <form action={createListAction} noValidate className="flex flex-col gap-4">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="projectId" value={projectId} />
            {createListState.status === "error" && createListState.message ? (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{createListState.message}</span>
              </Alert>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="list-name">List name</Label>
              <Input
                id="list-name"
                name="name"
                required
                maxLength={80}
                placeholder="e.g. Architecture, Announcements"
                disabled={createListPending}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="list-desc">Description (optional)</Label>
              <Input
                id="list-desc"
                name="description"
                maxLength={500}
                placeholder="What belongs in this list?"
                disabled={createListPending}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={createListPending}
                onClick={() => setNewListOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createListPending}>
                Create list
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
