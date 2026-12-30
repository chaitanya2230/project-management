import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), "/dashboard");

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/login?error=config_required`);
  }

  if (!code) {
    const fallbackPath =
      next === "/reset-password"
        ? "/forgot-password?error=invalid_link"
        : "/login?error=auth_failed";
    return NextResponse.redirect(`${origin}${fallbackPath}`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const fallbackPath =
      next === "/reset-password"
        ? "/forgot-password?error=invalid_link"
        : "/login?error=auth_failed";
    return NextResponse.redirect(`${origin}${fallbackPath}`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
