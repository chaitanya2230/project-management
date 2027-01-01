import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetUser } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

import { hasSupabaseAuthCookie, isProtectedPath, updateSession } from "@/lib/supabase/middleware";

describe("auth middleware / route protection", () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  it("classifies protected and public routes accurately", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
    expect(isProtectedPath("/settings/profile")).toBe(true);
    expect(isProtectedPath("/reset-password")).toBe(true);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/signup")).toBe(false);
    expect(isProtectedPath("/")).toBe(false);
  });

  it("detects standard and chunked Supabase auth cookies", () => {
    expect(hasSupabaseAuthCookie(new NextRequest("http://localhost:3000/"))).toBe(false);
    expect(
      hasSupabaseAuthCookie(
        new NextRequest("http://localhost:3000/", {
          headers: { cookie: "sb-proj-auth-token=abc" },
        }),
      ),
    ).toBe(true);
    expect(
      hasSupabaseAuthCookie(
        new NextRequest("http://localhost:3000/", {
          headers: { cookie: "sb-proj-auth-token.0=chunk0; sb-proj-auth-token.1=chunk1" },
        }),
      ),
    ).toBe(true);
  });

  it("fails closed when Supabase env vars are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const protectedRes = await updateSession(new NextRequest("http://localhost:3000/dashboard"));
    expect(protectedRes.status).toBe(307);
    expect(protectedRes.headers.get("location")).toBe(
      "http://localhost:3000/login?error=config_required",
    );

    const loginRes = await updateSession(new NextRequest("http://localhost:3000/login"));
    expect(loginRes.status).toBe(200);
  });

  it("skips Supabase auth calls when no session cookie is present", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-placeholder";

    const publicRes = await updateSession(new NextRequest("http://localhost:3000/"));
    expect(publicRes.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();

    const protectedRes = await updateSession(
      new NextRequest("http://localhost:3000/projects?tab=all"),
    );
    expect(protectedRes.status).toBe(307);
    expect(protectedRes.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fprojects%3Ftab%3Dall",
    );
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated visitors away from protected routes with next param", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-placeholder";
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const res = await updateSession(
      new NextRequest("http://localhost:3000/projects?tab=all", {
        headers: { cookie: "sb-example-auth-token=expired" },
      }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fprojects%3Ftab%3Dall",
    );
  });

  it("redirects unauthenticated visitors away from /reset-password to /forgot-password", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-placeholder";
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const res = await updateSession(
      new NextRequest("http://localhost:3000/reset-password", {
        headers: { cookie: "sb-example-auth-token=invalid" },
      }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/forgot-password?error=invalid_link",
    );
  });

  it("redirects signed-in users away from /login and /signup to /dashboard", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-placeholder";
    mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } } });

    const res = await updateSession(
      new NextRequest("http://localhost:3000/login", {
        headers: { cookie: "sb-example-auth-token=valid" },
      }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/dashboard");
  });
});
