import { cookies } from "next/headers";

export const ACTIVE_WORKSPACE_COOKIE = "teamboard_active_workspace";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads the persisted workspace ID hint cookie.
 * This value is NEVER trusted for authorization; callers must verify membership server-side.
 */
export async function getActiveWorkspaceCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
  if (!value || !UUID_PATTERN.test(value)) {
    return null;
  }
  return value;
}

export async function setActiveWorkspaceCookie(workspaceId: string): Promise<void> {
  if (!UUID_PATTERN.test(workspaceId)) {
    return;
  }
  const cookieStore = await cookies();
  try {
    cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  } catch {
    // Ignore cookie mutation errors inside read-only Server Components.
  }
}

export async function clearActiveWorkspaceCookie(): Promise<void> {
  const cookieStore = await cookies();
  try {
    cookieStore.delete(ACTIVE_WORKSPACE_COOKIE);
  } catch {
    // Ignore cookie mutation errors inside read-only Server Components.
  }
}
