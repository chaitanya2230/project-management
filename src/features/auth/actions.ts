"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AUTH_MESSAGES,
  mapLoginError,
  mapPasswordResetError,
  mapRecoveryError,
  mapSignupError,
} from "@/features/auth/errors";
import {
  extractFieldErrors,
  forgotPasswordSchema,
  loginSchema,
  profileSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/features/auth/schemas";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { getAppUrl } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthFormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: typeof formData.get("next") === "string" ? formData.get("next") : undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { status: "error", message: AUTH_MESSAGES.configRequired };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: mapLoginError(error) };
  }

  const target = safeRedirectPath(parsed.data.next, "/dashboard");
  redirect(target);
}

export async function signupAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signupSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    next: typeof formData.get("next") === "string" ? formData.get("next") : undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { status: "error", message: AUTH_MESSAGES.configRequired };
  }

  const nextPath = safeRedirectPath(parsed.data.next, "/dashboard");
  const emailRedirectTo = `${getAppUrl()}/auth/callback?next=${encodeURIComponent(nextPath)}`;

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.displayName },
      emailRedirectTo,
    },
  });

  if (error) {
    return { status: "error", message: mapSignupError(error) };
  }

  if (data.session) {
    redirect(nextPath);
  }

  return {
    status: "success",
    message: AUTH_MESSAGES.signupSuccessConfirm,
  };
}

export async function logoutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function forgotPasswordAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please enter a valid email address.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { status: "error", message: AUTH_MESSAGES.configRequired };
  }

  const redirectTo = `${getAppUrl()}/auth/callback?next=${encodeURIComponent("/reset-password")}`;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo,
  });

  if (error) {
    const mapped = mapRecoveryError(error);
    if (mapped) {
      return { status: "error", message: mapped };
    }
  }

  return {
    status: "success",
    message: AUTH_MESSAGES.forgotPasswordNeutral,
  };
}

export async function resetPasswordAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { status: "error", message: AUTH_MESSAGES.configRequired };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "error", message: AUTH_MESSAGES.invalidRecoveryLink };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: mapPasswordResetError(error) };
  }

  redirect("/dashboard?notice=password_updated");
}

export async function updateProfileAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = profileSchema.safeParse({
    displayName: formData.get("displayName"),
    avatarUrl: typeof formData.get("avatarUrl") === "string" ? formData.get("avatarUrl") : "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { status: "error", message: AUTH_MESSAGES.configRequired };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: "error", message: AUTH_MESSAGES.unauthenticated };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      avatar_url: parsed.data.avatarUrl,
    })
    .eq("id", user.id);

  if (error) {
    return { status: "error", message: AUTH_MESSAGES.genericError };
  }

  revalidatePath("/settings");
  revalidatePath("/", "layout");

  return {
    status: "success",
    message: AUTH_MESSAGES.profileUpdated,
  };
}
