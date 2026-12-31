"use server";

import { revalidatePath } from "next/cache";
import { deleteTimeEntrySchema, logTimeEntrySchema } from "@/features/reporting/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ReportingActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function logTimeEntryAction(
  _prev: ReportingActionState,
  formData: FormData,
): Promise<ReportingActionState> {
  const parsed = logTimeEntrySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    taskId: formData.get("taskId"),
    durationMinutes: formData.get("durationMinutes"),
    workDate: formData.get("workDate"),
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid time entry." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { data: member } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member || member.role === "viewer") {
    return { status: "error", message: "You do not have permission to log time." };
  }

  const { error } = await supabase.from("time_entries").insert({
    workspace_id: parsed.data.workspaceId,
    task_id: parsed.data.taskId,
    user_id: user.id,
    duration_minutes: parsed.data.durationMinutes,
    work_date: parsed.data.workDate,
    note: parsed.data.note,
  });

  if (error) return { status: "error", message: "Could not log time entry." };

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/reports`);
  return { status: "success", message: "Time logged." };
}

export async function deleteTimeEntryAction(
  _prev: ReportingActionState,
  formData: FormData,
): Promise<ReportingActionState> {
  const parsed = deleteTimeEntrySchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    entryId: formData.get("entryId"),
  });
  if (!parsed.success) return { status: "error", message: "Invalid time entry reference." };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Supabase is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Please sign in to continue." };

  const { data: member } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", parsed.data.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member || member.role === "viewer") {
    return { status: "error", message: "You do not have permission to delete time entries." };
  }

  const { data: deleted, error } = await supabase
    .from("time_entries")
    .delete()
    .eq("id", parsed.data.entryId)
    .eq("workspace_id", parsed.data.workspaceId)
    .select("id");

  if (error) return { status: "error", message: "Could not delete time entry." };
  if (!deleted || deleted.length === 0) {
    return { status: "error", message: "Time entry not found or permission denied." };
  }

  revalidatePath(`/workspaces/${parsed.data.workspaceId}/reports`);
  return { status: "success", message: "Time entry deleted." };
}
