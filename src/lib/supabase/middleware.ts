import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/projects",
  "/tasks",
  "/team",
  "/settings",
  "/workspaces",
  "/reset-password",
];

const AUTH_GUEST_ONLY_PATHS = ["/login", "/signup"];
const SUPABASE_AUTH_COOKIE_PATTERN = /^sb-.+-auth-token(?:\.\d+)?$/;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((cookie) => SUPABASE_AUTH_COOKIE_PATTERN.test(cookie.name));
}

function copyCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
}

function buildUnauthenticatedRedirect(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  if (pathname !== "/reset-password") {
    loginUrl.searchParams.set("next", `${pathname}${search}`);
  } else {
    loginUrl.pathname = "/forgot-password";
    loginUrl.searchParams.set("error", "invalid_link");
  }
  return NextResponse.redirect(loginUrl);
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const env = getSupabaseEnv();

  // Fail closed when Supabase environment variables are missing.
  if (!env) {
    if (isProtectedPath(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "?error=config_required";
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  // Fast path: skip Supabase client creation and auth round-trip when no session cookie exists.
  if (!hasSupabaseAuthCookie(request)) {
    if (isProtectedPath(pathname)) {
      return buildUnauthenticatedRedirect(request);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedPath(pathname)) {
    const redirectResponse = buildUnauthenticatedRedirect(request);
    copyCookies(response, redirectResponse);
    return redirectResponse;
  }

  if (user && AUTH_GUEST_ONLY_PATHS.includes(pathname)) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    const redirectResponse = NextResponse.redirect(dashboardUrl);
    copyCookies(response, redirectResponse);
    return redirectResponse;
  }

  return response;
}
