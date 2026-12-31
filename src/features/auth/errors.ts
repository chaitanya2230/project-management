const CONFIG_REQUIRED_MESSAGE =
  "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to enable authentication.";

export const AUTH_MESSAGES = {
  configRequired: CONFIG_REQUIRED_MESSAGE,
  invalidCredentials: "Invalid email or password.",
  emailNotConfirmed: "Please confirm your email address using the link sent to your inbox.",
  rateLimited: "Too many attempts. Please wait a moment and try again.",
  serviceUnavailable: "Authentication service is temporarily unavailable. Please try again.",
  signupSuccessConfirm:
    "Account created. If this email is eligible, check your inbox for a confirmation link before signing in.",
  forgotPasswordNeutral:
    "If an account matches that email address, we sent a password recovery link. Check your inbox and spam folder.",
  invalidRecoveryLink:
    "That recovery link is invalid or has expired. Please request a new password reset link.",
  genericError: "Something went wrong. Please try again.",
  profileUpdated: "Profile updated successfully.",
  unauthenticated: "Please sign in to continue.",
} as const;

interface ErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

function isServiceOrNetworkError(error: ErrorLike | null | undefined): boolean {
  const msg = (error?.message ?? "").toLowerCase();
  const status = error?.status ?? 0;
  return (
    status >= 500 ||
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("invalid api key") ||
    msg.includes("no api key")
  );
}

export function mapLoginError(error: ErrorLike | null | undefined): string {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (code === "over_request_rate_limit" || msg.includes("rate limit") || error?.status === 429) {
    return AUTH_MESSAGES.rateLimited;
  }
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return AUTH_MESSAGES.emailNotConfirmed;
  }
  if (isServiceOrNetworkError(error)) {
    return AUTH_MESSAGES.serviceUnavailable;
  }
  return AUTH_MESSAGES.invalidCredentials;
}

export function mapSignupError(error: ErrorLike | null | undefined): string {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (code === "over_request_rate_limit" || msg.includes("rate limit") || error?.status === 429) {
    return AUTH_MESSAGES.rateLimited;
  }
  if (code === "weak_password" || msg.includes("password should")) {
    return "Please choose a stronger password (at least 8 characters with letters and numbers).";
  }
  if (code === "user_already_exists" || msg.includes("already registered")) {
    return "Unable to create an account with that email. Try signing in or recovering your password.";
  }
  if (isServiceOrNetworkError(error)) {
    return AUTH_MESSAGES.serviceUnavailable;
  }
  return AUTH_MESSAGES.genericError;
}

export function mapRecoveryError(error: ErrorLike | null | undefined): string | null {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (code === "over_request_rate_limit" || msg.includes("rate limit") || error?.status === 429) {
    return AUTH_MESSAGES.rateLimited;
  }
  // Return null to allow showing the neutral success message (prevents email enumeration).
  return null;
}

export function mapPasswordResetError(error: ErrorLike | null | undefined): string {
  const msg = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (code === "same_password" || msg.includes("different from the old")) {
    return "Choose a new password that differs from your current password.";
  }
  if (code === "over_request_rate_limit" || msg.includes("rate limit") || error?.status === 429) {
    return AUTH_MESSAGES.rateLimited;
  }
  return AUTH_MESSAGES.genericError;
}
