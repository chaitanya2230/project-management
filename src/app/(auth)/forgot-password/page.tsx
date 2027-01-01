import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { AUTH_MESSAGES } from "@/features/auth/errors";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Forgot password",
};

interface ForgotPasswordPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const params = await searchParams;

  let initialNotice: string | null = null;
  if (!isSupabaseConfigured()) {
    initialNotice = AUTH_MESSAGES.configRequired;
  } else if (params.error === "invalid_link") {
    initialNotice = AUTH_MESSAGES.invalidRecoveryLink;
  }

  return (
    <AuthCard
      title="Recover your password"
      description="Enter your email address and we will send a password reset link if an account exists."
      footer={
        <Link
          href="/login"
          className="font-semibold text-violet-600 hover:text-violet-700 hover:underline dark:text-violet-400 dark:hover:text-violet-300"
        >
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm initialNotice={initialNotice} />
    </AuthCard>
  );
}
