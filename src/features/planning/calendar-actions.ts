"use server";

import { revalidatePath } from "next/cache";
import {
  createCalendarEventSchema,
  deleteCalendarEventSchema,
  rescheduleCalendarItemSchema,
  updateCalendarEventSchema,
} from "@/features/planning/calendar-schemas";
import {
  computeShiftedEventDates,
  formatTimestampInTimezone,
  resolveSafeTimezone,
  zonedDateTimeToUtcIso,
} from "@/features/planning/calendar-utils";
import {
  canCreateCalendarEvent,
  canEditMilestone,
  canManageCalendarEvent,
  canManageTaskPlanning,
} from "@/lib/auth/permissions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/types/domain";

export interface CalendarActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

const MESSAGES = {
  configRequired:
    "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  notFound: "Item or project not found.",
  archived: "This project is archived and read-only.",
  invalidTime: "Invalid event date or time range.",
  generic: "Something went wrong. Please try again.",
} as const;

async function getCallerRole(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  workspaceId: string,
  userId: string,
): Promise<WorkspaceRole | null> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return data.role;
}

async function getProjectStatus(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  workspaceId: string,
  projectId: string,
): Promise<"active" | "archived" | null> {
  const { data } = await supabase
    .from("projects")
    .select("status")
    .eq("workspace_id", workspaceId)
    .eq("id", projectId)
    .maybeSingle();
  return data?.status ?? null;
}

function revalidateCalendarViews(workspaceId: string, projectId: string) {
  revalidatePath(`/workspaces/${workspaceId}/projects/${projectId}/calendar`);
  revalidatePath(`/workspaces/${workspaceId}/projects/${projectId}`);
  revalidatePath(`/workspaces/${workspaceId}/calendar`);
  revalidatePath(`/workspaces/${workspaceId}/tasks`);
}

function buildEventTimestamps(params: {
  isAllDay: boolean;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  eventTimezone: string;
}): { ok: true; startAt: string | null; endAt: string | null; timezone: string } | { ok: false } {
  const timezone = resolveSafeTimezone(params.eventTimezone);
  if (params.isAllDay) {
    return { ok: true, startAt: null, endAt: null, timezone };
  }

  const startAt = zonedDateTimeToUtcIso(params.startDate, params.startTime, timezone);
  const endAt = zonedDateTimeToUtcIso(params.endDate, params.endTime, timezone);
  if (!startAt || !endAt || new Date(endAt).getTime() <= new Date(startAt).getTime()) {
    return { ok: false };
  }
  return { ok: true, startAt, endAt, timezone };
}

export async function createCalendarEventAction(
  _prev: CalendarActionState,
  formData: FormData,
): Promise<CalendarActionState> {
  const rawParticipants = formData.getAll("participantIds").map(String).filter(Boolean);
  const parsed = createCalendarEventSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    description: formData.get("description") ?? undefined,
    isAllDay: formData.get("isAllDay") !== "false",
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    startTime: formData.get("startTime") ?? "",
    endTime: formData.get("endTime") ?? "",
    eventTimezone: formData.get("eventTimezone") ?? "UTC",
    location: formData.get("location") ?? undefined,
    participantIds: rawParticipants,
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? MESSAGES.invalidTime };
  }

  const ts = buildEventTimestamps(parsed.data);
  if (!ts.ok) return { status: "error", message: MESSAGES.invalidTime };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role || !canCreateCalendarEvent(role))
    return { status: "error", message: MESSAGES.forbidden };

  const projectStatus = await getProjectStatus(
    supabase,
    parsed.data.workspaceId,
    parsed.data.projectId,
  );
  if (!projectStatus) return { status: "error", message: MESSAGES.notFound };
  if (projectStatus === "archived") return { status: "error", message: MESSAGES.archived };

  const { data: created, error } = await supabase
    .from("calendar_events")
    .insert({
      workspace_id: parsed.data.workspaceId,
      project_id: parsed.data.projectId,
      title: parsed.data.title,
      description: parsed.data.description,
      is_all_day: parsed.data.isAllDay,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      start_at: ts.startAt,
      end_at: ts.endAt,
      event_timezone: ts.timezone,
      location: parsed.data.location,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !created) return { status: "error", message: MESSAGES.generic };

  let participantWarning = false;
  if (parsed.data.participantIds.length > 0) {
    const { data: validMembers, error: validMembersError } = await supabase
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", parsed.data.workspaceId)
      .in("user_id", parsed.data.participantIds);

    if (validMembersError) {
      console.error("[calendar] failed to validate event participants", {
        code: validMembersError.code,
      });
      participantWarning = true;
    } else {
      const uniqueIds = Array.from(new Set((validMembers ?? []).map((m) => m.user_id)));
      if (uniqueIds.length > 0) {
        const { error: partInsertError } = await supabase
          .from("calendar_event_participants")
          .insert(
            uniqueIds.map((uid) => ({
              event_id: created.id,
              workspace_id: parsed.data.workspaceId,
              user_id: uid,
            })),
          );
        if (partInsertError) {
          console.error("[calendar] failed to insert event participants", {
            code: partInsertError.code,
          });
          participantWarning = true;
        }
      }
    }
  }

  revalidateCalendarViews(parsed.data.workspaceId, parsed.data.projectId);
  return {
    status: "success",
    message: participantWarning
      ? "Event created, but participants could not be saved. Edit the event to retry."
      : "Event created.",
  };
}

export async function updateCalendarEventAction(
  _prev: CalendarActionState,
  formData: FormData,
): Promise<CalendarActionState> {
  const rawParticipants = formData.getAll("participantIds").map(String).filter(Boolean);
  const parsed = updateCalendarEventSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    eventId: formData.get("eventId"),
    title: formData.get("title"),
    description: formData.get("description") ?? undefined,
    isAllDay: formData.get("isAllDay") !== "false",
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    startTime: formData.get("startTime") ?? "",
    endTime: formData.get("endTime") ?? "",
    eventTimezone: formData.get("eventTimezone") ?? "UTC",
    location: formData.get("location") ?? undefined,
    participantIds: rawParticipants,
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? MESSAGES.invalidTime };
  }

  const ts = buildEventTimestamps(parsed.data);
  if (!ts.ok) return { status: "error", message: MESSAGES.invalidTime };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const [existingRes, projectStatus] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, created_by")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.eventId)
      .maybeSingle(),
    getProjectStatus(supabase, parsed.data.workspaceId, parsed.data.projectId),
  ]);

  if (!existingRes.data || !projectStatus) return { status: "error", message: MESSAGES.notFound };
  if (projectStatus === "archived") return { status: "error", message: MESSAGES.archived };

  if (
    !canManageCalendarEvent({
      actorRole: role,
      actorUserId: user.id,
      eventCreatedBy: existingRes.data.created_by,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: updated, error } = await supabase
    .from("calendar_events")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      is_all_day: parsed.data.isAllDay,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      start_at: ts.startAt,
      end_at: ts.endAt,
      event_timezone: ts.timezone,
      location: parsed.data.location,
    })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.eventId)
    .select("id");

  if (error || !updated || updated.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  // Sync participants against verified workspace members
  const { data: validMembers, error: validMembersError } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", parsed.data.workspaceId)
    .in(
      "user_id",
      parsed.data.participantIds.length > 0
        ? parsed.data.participantIds
        : ["00000000-0000-4000-8000-000000000000"],
    );
  if (validMembersError) {
    console.error("[calendar] failed to validate participants on update", {
      code: validMembersError.code,
    });
    return {
      status: "error",
      message: "Event details saved, but participants could not be updated.",
    };
  }
  const desiredIds = new Set((validMembers ?? []).map((m) => m.user_id));

  const { data: currentParts, error: currentPartsError } = await supabase
    .from("calendar_event_participants")
    .select("user_id")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("event_id", parsed.data.eventId);
  if (currentPartsError) {
    console.error("[calendar] failed to read current participants on update", {
      code: currentPartsError.code,
    });
    return {
      status: "error",
      message: "Event details saved, but participants could not be updated.",
    };
  }

  const currentIds = new Set((currentParts ?? []).map((p) => p.user_id));
  const toRemove = Array.from(currentIds).filter((id) => !desiredIds.has(id));
  const toAdd = Array.from(desiredIds).filter((id) => !currentIds.has(id));

  if (toRemove.length > 0) {
    const { error: removeError } = await supabase
      .from("calendar_event_participants")
      .delete()
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("event_id", parsed.data.eventId)
      .in("user_id", toRemove);
    if (removeError) {
      console.error("[calendar] failed to remove event participants", { code: removeError.code });
      return {
        status: "error",
        message: "Event details saved, but some participants could not be removed.",
      };
    }
  }
  if (toAdd.length > 0) {
    const { error: addError } = await supabase.from("calendar_event_participants").insert(
      toAdd.map((uid) => ({
        event_id: parsed.data.eventId,
        workspace_id: parsed.data.workspaceId,
        user_id: uid,
      })),
    );
    if (addError) {
      console.error("[calendar] failed to add event participants", { code: addError.code });
      return {
        status: "error",
        message: "Event details saved, but some participants could not be added.",
      };
    }
  }

  revalidateCalendarViews(parsed.data.workspaceId, parsed.data.projectId);
  return { status: "success", message: "Event updated." };
}

export async function deleteCalendarEventAction(
  _prev: CalendarActionState,
  formData: FormData,
): Promise<CalendarActionState> {
  const parsed = deleteCalendarEventSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    projectId: formData.get("projectId"),
    eventId: formData.get("eventId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid event reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { status: "error", message: MESSAGES.forbidden };

  const [existingRes, projectStatus] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, created_by")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.eventId)
      .maybeSingle(),
    getProjectStatus(supabase, parsed.data.workspaceId, parsed.data.projectId),
  ]);

  if (!existingRes.data || !projectStatus) return { status: "error", message: MESSAGES.notFound };
  if (projectStatus === "archived") return { status: "error", message: MESSAGES.archived };

  if (
    !canManageCalendarEvent({
      actorRole: role,
      actorUserId: user.id,
      eventCreatedBy: existingRes.data.created_by,
    })
  ) {
    return { status: "error", message: MESSAGES.forbidden };
  }

  const { data: deleted, error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.eventId)
    .select("id");

  if (error || !deleted || deleted.length === 0) {
    return { status: "error", message: MESSAGES.generic };
  }

  revalidateCalendarViews(parsed.data.workspaceId, parsed.data.projectId);
  return { status: "success", message: "Event deleted." };
}

export async function rescheduleCalendarItemAction(input: {
  workspaceId: string;
  projectId: string;
  kind: "task" | "milestone" | "event";
  itemId: string;
  targetDate: string;
}): Promise<{ ok: true; previousDate: string } | { ok: false; error: string }> {
  const parsed = rescheduleCalendarItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid reschedule request." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, error: MESSAGES.configRequired };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: MESSAGES.unauthenticated };

  const role = await getCallerRole(supabase, parsed.data.workspaceId, user.id);
  if (!role) return { ok: false, error: MESSAGES.forbidden };

  const projectStatus = await getProjectStatus(
    supabase,
    parsed.data.workspaceId,
    parsed.data.projectId,
  );
  if (!projectStatus) return { ok: false, error: MESSAGES.notFound };
  if (projectStatus === "archived") return { ok: false, error: MESSAGES.archived };

  if (parsed.data.kind === "task") {
    if (!canManageTaskPlanning(role)) {
      return { ok: false, error: "Only workspace owners can change task due dates." };
    }
    const { data: task } = await supabase
      .from("tasks")
      .select("id, start_date, due_date")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.itemId)
      .maybeSingle();

    if (!task || !task.due_date) return { ok: false, error: MESSAGES.notFound };
    const nextStart =
      task.start_date && task.start_date > parsed.data.targetDate
        ? parsed.data.targetDate
        : task.start_date;

    const { data: updated, error } = await supabase
      .from("tasks")
      .update({ start_date: nextStart, due_date: parsed.data.targetDate })
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.itemId)
      .select("id");

    if (error) return { ok: false, error: MESSAGES.generic };
    if (!updated || updated.length === 0) return { ok: false, error: MESSAGES.forbidden };
    revalidateCalendarViews(parsed.data.workspaceId, parsed.data.projectId);
    return { ok: true, previousDate: task.due_date };
  }

  if (parsed.data.kind === "milestone") {
    if (!canEditMilestone(role)) return { ok: false, error: MESSAGES.forbidden };
    const { data: ms } = await supabase
      .from("milestones")
      .select("id, due_date")
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.itemId)
      .maybeSingle();

    if (!ms) return { ok: false, error: MESSAGES.notFound };
    const { data: updated, error } = await supabase
      .from("milestones")
      .update({ due_date: parsed.data.targetDate })
      .eq("workspace_id", parsed.data.workspaceId)
      .eq("project_id", parsed.data.projectId)
      .eq("id", parsed.data.itemId)
      .select("id");

    if (error) return { ok: false, error: MESSAGES.generic };
    if (!updated || updated.length === 0) return { ok: false, error: MESSAGES.forbidden };
    revalidateCalendarViews(parsed.data.workspaceId, parsed.data.projectId);
    return { ok: true, previousDate: ms.due_date };
  }

  // Event reschedule (preserves duration and wall-clock time across DST transitions)
  const { data: ev } = await supabase
    .from("calendar_events")
    .select("id, created_by, is_all_day, start_date, end_date, start_at, end_at, event_timezone")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.itemId)
    .maybeSingle();

  if (!ev) return { ok: false, error: MESSAGES.notFound };
  if (
    !canManageCalendarEvent({
      actorRole: role,
      actorUserId: user.id,
      eventCreatedBy: ev.created_by,
    })
  ) {
    return { ok: false, error: MESSAGES.forbidden };
  }

  const shifted = computeShiftedEventDates({
    oldStartDate: ev.start_date,
    oldEndDate: ev.end_date,
    targetStartDate: parsed.data.targetDate,
  });

  const tz = resolveSafeTimezone(ev.event_timezone);
  let nextStartAt: string | null = null;
  let nextEndAt: string | null = null;
  if (!ev.is_all_day && ev.start_at && ev.end_at) {
    const startParts = formatTimestampInTimezone(ev.start_at, tz);
    const endParts = formatTimestampInTimezone(ev.end_at, tz);
    nextStartAt = zonedDateTimeToUtcIso(shifted.startDate, startParts.time, tz);
    nextEndAt = zonedDateTimeToUtcIso(shifted.endDate, endParts.time, tz);
    if (
      !nextStartAt ||
      !nextEndAt ||
      new Date(nextEndAt).getTime() <= new Date(nextStartAt).getTime()
    ) {
      return { ok: false, error: MESSAGES.invalidTime };
    }
  }

  const { data: updated, error } = await supabase
    .from("calendar_events")
    .update({
      start_date: shifted.startDate,
      end_date: shifted.endDate,
      start_at: nextStartAt,
      end_at: nextEndAt,
    })
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("project_id", parsed.data.projectId)
    .eq("id", parsed.data.itemId)
    .select("id");

  if (error) return { ok: false, error: MESSAGES.generic };
  if (!updated || updated.length === 0) return { ok: false, error: MESSAGES.forbidden };
  revalidateCalendarViews(parsed.data.workspaceId, parsed.data.projectId);
  return { ok: true, previousDate: ev.start_date };
}
