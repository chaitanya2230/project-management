import { cache } from "react";
import { createServerSupabaseClient, hasSupabaseAuthCookie } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";

export interface AuthenticatedUserSummary {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
}

/**
 * Request-scoped cached auth lookup.
 * Short-circuits before contacting Supabase when no auth cookie is present.
 */
export const getCurrentUser = cache(async () => {
  if (!(await hasSupabaseAuthCookie())) {
    return null;
  }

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
});

/**
 * Request-scoped cached profile lookup reusing getCurrentUser()
 * so layouts and pages share a single auth verification per HTTP request.
 */
export const getCurrentProfile = cache(
  async (): Promise<{
    user: AuthenticatedUserSummary | null;
    profile: ProfileRow | null;
  }> => {
    const user = await getCurrentUser();
    if (!user) {
      return { user: null, profile: null };
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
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
  },
);
