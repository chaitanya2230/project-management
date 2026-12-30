import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";

export interface AuthenticatedUserSummary {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
}

export async function getCurrentUser() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

export async function getCurrentProfile(): Promise<{
  user: AuthenticatedUserSummary | null;
  profile: ProfileRow | null;
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { user: null, profile: null };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, created_at, updated_at")
    .eq("id", user.id)
    .maybeSingle();

  const metaName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "";
  const fallbackName = metaName || user.email?.split("@")[0] || "TeamBoard User";

  return {
    user: {
      id: user.id,
      email: user.email ?? null,
      displayName: profile?.display_name ?? fallbackName,
      avatarUrl: profile?.avatar_url ?? null,
    },
    profile: profile ?? null,
  };
}
