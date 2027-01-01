"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  createCalendarEventAction,
  updateCalendarEventAction,
  type CalendarActionState,
} from "@/features/planning/calendar-actions";
import {
  formatTimestampInTimezone,
  type CalendarEventEntry,
} from "@/features/planning/calendar-utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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

const INITIAL_STATE: CalendarActionState = { status: "idle" };

const TIMEZONE_OPTIONS = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

interface CalendarEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  projectId: string;
  members: { userId: string; displayName: string }[];
  defaultTimezone: string;
  initialDate?: string;
  event?: CalendarEventEntry | null;
}

export function CalendarEventDialog({
  open,
  onOpenChange,
  workspaceId,
  projectId,
  members,
  defaultTimezone,
  initialDate,
  event = null,
}: CalendarEventDialogProps) {
  const router = useRouter();
  const isEditing = Boolean(event);

  const initialStartDate = event?.startDate ?? initialDate ?? "2027-01-01";
  const initialEndDate = event?.endDate ?? initialDate ?? "2027-01-01";
  const initialTz = event?.eventTimezone ?? defaultTimezone;

  const [isAllDay, setIsAllDay] = React.useState(event ? event.isAllDay : true);
  const [selectedParticipants, setSelectedParticipants] = React.useState<string[]>(
    event?.participantIds ?? [],
  );

  const [createState, createAction, createPending] = React.useActionState(
    createCalendarEventAction,
    INITIAL_STATE,
  );
  const [updateState, updateAction, updatePending] = React.useActionState(
    updateCalendarEventAction,
    INITIAL_STATE,
  );

  const state = isEditing ? updateState : createState;
  const pending = isEditing ? updatePending : createPending;

  React.useEffect(() => {
    setIsAllDay(event ? event.isAllDay : true);
    setSelectedParticipants(event?.participantIds ?? []);
  }, [event, open]);

  React.useEffect(() => {
    if (state.status === "success") {
      onOpenChange(false);
      router.refresh();
    }
  }, [onOpenChange, router, state.status]);

  const startTimeDefault =
    event && !event.isAllDay && event.startAt
      ? formatTimestampInTimezone(event.startAt, initialTz).time
      : "09:00";
  const endTimeDefault =
    event && !event.isAllDay && event.endAt
      ? formatTimestampInTimezone(event.endAt, initialTz).time
      : "10:00";

  const tzOptions = React.useMemo(() => {
    const set = new Set<string>(TIMEZONE_OPTIONS);
    set.add(defaultTimezone);
    if (event?.eventTimezone) set.add(event.eventTimezone);
    return Array.from(set).sort();
  }, [defaultTimezone, event?.eventTimezone]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit calendar event" : "Add calendar event"}</DialogTitle>
          <DialogDescription>
            Independent project event — never creates a duplicate task.
          </DialogDescription>
        </DialogHeader>

        <form
          action={isEditing ? updateAction : createAction}
          noValidate
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="projectId" value={projectId} />
          {event ? <input type="hidden" name="eventId" value={event.id} /> : null}
          <input type="hidden" name="isAllDay" value={isAllDay ? "true" : "false"} />
          {selectedParticipants.map((uid) => (
            <input key={uid} type="hidden" name="participantIds" value={uid} />
          ))}

          {state.status === "error" && state.message ? (
            <Alert variant="destructive" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{state.message}</span>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-title">Event title</Label>
            <Input
              id="ev-title"
              name="title"
              required
              maxLength={150}
              defaultValue={event?.title ?? ""}
              placeholder="e.g. Sprint Review"
              disabled={pending}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-desc">Description (optional)</Label>
            <textarea
              id="ev-desc"
              name="description"
              rows={2}
              maxLength={3000}
              defaultValue={event?.description ?? ""}
              disabled={pending}
              className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[var(--foreground)]">
            <input
              type="checkbox"
              checked={isAllDay}
              onChange={(e) => setIsAllDay(e.target.checked)}
            />
            All-day event
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ev-start-date">Start date</Label>
              <Input
                id="ev-start-date"
                name="startDate"
                type="date"
                required
                defaultValue={initialStartDate}
                disabled={pending}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ev-end-date">End date</Label>
              <Input
                id="ev-end-date"
                name="endDate"
                type="date"
                required
                defaultValue={initialEndDate}
                disabled={pending}
              />
            </div>
          </div>

          {!isAllDay ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ev-start-time">Start time</Label>
                <Input
                  id="ev-start-time"
                  name="startTime"
                  type="time"
                  required
                  defaultValue={startTimeDefault}
                  disabled={pending}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ev-end-time">End time</Label>
                <Input
                  id="ev-end-time"
                  name="endTime"
                  type="time"
                  required
                  defaultValue={endTimeDefault}
                  disabled={pending}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ev-tz">Timezone</Label>
                <select
                  id="ev-tz"
                  name="eventTimezone"
                  defaultValue={initialTz}
                  disabled={pending}
                  className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)]"
                >
                  {tzOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <input type="hidden" name="eventTimezone" value={initialTz} />
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-location">Location (optional)</Label>
            <Input
              id="ev-location"
              name="location"
              maxLength={200}
              defaultValue={event?.location ?? ""}
              placeholder="e.g. Conference Room B / Video Call"
              disabled={pending}
            />
          </div>

          {members.length > 0 ? (
            <fieldset className="flex flex-col gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs">
              <legend className="px-1 font-medium text-[var(--foreground)]">
                Participants (optional)
              </legend>
              <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto">
                {members.map((m) => (
                  <label key={m.userId} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedParticipants.includes(m.userId)}
                      onChange={() =>
                        setSelectedParticipants((prev) =>
                          prev.includes(m.userId)
                            ? prev.filter((id) => id !== m.userId)
                            : [...prev, m.userId],
                        )
                      }
                    />
                    <span className="text-[var(--foreground)]">{m.displayName}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : isEditing ? (
                "Save event"
              ) : (
                "Create event"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
