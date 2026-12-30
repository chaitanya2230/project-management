import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_MESSAGES } from "@/features/auth/errors";

const { mockRedirect, mockRevalidatePath, mockCreateServerSupabaseClient } = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockRevalidatePath: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import {
  forgotPasswordAction,
  loginAction,
  logoutAction,
  resetPasswordAction,
  signupAction,
  updateProfileAction,
} from "@/features/auth/actions";

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("auth server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails closed with config message when Supabase is not configured", async () => {
    mockCreateServerSupabaseClient.mockResolvedValue(null);
    const result = await loginAction(
      { status: "idle" },
      makeFormData({ email: "user@example.com", password: "Password1" }),
    );
    expect(result).toEqual({ status: "error", message: AUTH_MESSAGES.configRequired });
  });

  it("returns invalid credentials message when signInWithPassword fails", async () => {
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({
          error: { message: "Invalid login credentials" },
        }),
      },
    });
    const result = await loginAction(
      { status: "idle" },
      makeFormData({ email: "user@example.com", password: "WrongPassword1" }),
    );
    expect(result).toEqual({ status: "error", message: AUTH_MESSAGES.invalidCredentials });
  });

  it("sanitizes external next redirect after successful login", async () => {
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
      },
    });
    await expect(
      loginAction(
        { status: "idle" },
        makeFormData({
          email: "user@example.com",
          password: "Password1",
          next: "https://evil.example/steal",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("returns confirmation notice on signup without active session", async () => {
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      },
    });
    const result = await signupAction(
      { status: "idle" },
      makeFormData({
        displayName: "Taylor",
        email: "taylor@example.com",
        password: "Password1",
        confirmPassword: "Password1",
      }),
    );
    expect(result.status).toBe("success");
    expect(result.message).toBe(AUTH_MESSAGES.signupSuccessConfirm);
  });

  it("signs out and redirects to /login", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    mockCreateServerSupabaseClient.mockResolvedValue({ auth: { signOut } });

    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("returns neutral confirmation on forgotPasswordAction even when provider errors", async () => {
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        resetPasswordForEmail: vi.fn().mockResolvedValue({ error: { message: "User not found" } }),
      },
    });
    const result = await forgotPasswordAction(
      { status: "idle" },
      makeFormData({ email: "ghost@example.com" }),
    );
    expect(result).toEqual({ status: "success", message: AUTH_MESSAGES.forgotPasswordNeutral });
  });

  it("rejects resetPasswordAction when no authenticated recovery session exists", async () => {
    const updateUser = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
        updateUser,
      },
    });
    const result = await resetPasswordAction(
      { status: "idle" },
      makeFormData({ password: "Password1", confirmPassword: "Password1" }),
    );
    expect(result).toEqual({ status: "error", message: AUTH_MESSAGES.invalidRecoveryLink });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("updates only current authenticated user's profile fields", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-123" } }, error: null }),
      },
      from: vi.fn().mockReturnValue({ update }),
    });

    const result = await updateProfileAction(
      { status: "idle" },
      makeFormData({ displayName: "Updated Name", avatarUrl: "https://example.com/a.png" }),
    );
    expect(result).toEqual({ status: "success", message: AUTH_MESSAGES.profileUpdated });
    expect(update).toHaveBeenCalledWith({
      display_name: "Updated Name",
      avatar_url: "https://example.com/a.png",
    });
    expect(eq).toHaveBeenCalledWith("id", "user-123");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/settings");
  });

  it("rejects updateProfileAction when unauthenticated", async () => {
    mockCreateServerSupabaseClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      },
    });
    const result = await updateProfileAction(
      { status: "idle" },
      makeFormData({ displayName: "Hacker", avatarUrl: "" }),
    );
    expect(result).toEqual({ status: "error", message: AUTH_MESSAGES.unauthenticated });
  });
});
