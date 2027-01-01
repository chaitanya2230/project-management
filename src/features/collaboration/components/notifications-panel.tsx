"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, CheckCircle2, Loader2 } from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type CollabActionState,
} from "@/features/collaboration/actions";
import type { NotificationItem } from "@/features/collaboration/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const INITIAL_STATE: CollabActionState = { status: "idle" };

function MarkReadButton({
  workspaceId,
  notificationId,
}: {
  workspaceId: string;
  notificationId: string;
}) {
  const [state, action, pending] = React.useActionState(markNotificationReadAction, INITIAL_STATE);
  return (
    <form action={action}>
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="notificationId" value={notificationId} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending || state.status === "success"}
      >
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        Mark read
      </Button>
    </form>
  );
}

interface NotificationsPanelProps {
  workspaceId: string;
  items: NotificationItem[];
}

export function NotificationsPanel({ workspaceId, items }: NotificationsPanelProps) {
  const [bulkPending, startTransition] = React.useTransition();
  const unreadCount = items.filter((n) => !n.readAt).length;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Bell className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            Inbox
            {unreadCount > 0 ? <Badge variant="default">{unreadCount} unread</Badge> : null}
          </CardTitle>
          <CardDescription>Only visible to you. Updated by workspace events.</CardDescription>
        </div>
        {unreadCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={bulkPending}
            onClick={() => startTransition(() => void markAllNotificationsReadAction(workspaceId))}
          >
            {bulkPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
            )}
            Mark all read
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="pt-4">
        {items.length === 0 ? (
          <EmptyState
            compact
            icon={<Bell className="h-4 w-4" aria-hidden="true" />}
            title="You're all caught up"
            description="No notifications yet. Mentions, assignments, and discussion replies will show here."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors ${
                  !item.readAt
                    ? "border-[var(--primary-border)] bg-[var(--primary-subtle)]/35"
                    : "border-[var(--border)] bg-[var(--surface)]"
                }`}
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    {!item.readAt ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]"
                        aria-label="Unread"
                      />
                    ) : null}
                    {item.linkPath ? (
                      <Link
                        href={item.linkPath}
                        className="truncate text-sm font-medium text-[var(--foreground)] hover:text-[var(--primary)] hover:underline"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <span className="truncate text-sm font-medium text-[var(--foreground)]">
                        {item.title}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                {!item.readAt ? (
                  <MarkReadButton workspaceId={workspaceId} notificationId={item.id} />
                ) : (
                  <Badge variant="outline">Read</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
