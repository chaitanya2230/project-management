import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/features/auth/components/auth-card";
import { LoginForm } from "@/features/auth/components/login-form";
import { AUTH_MESSAGES } from "@/features/auth/errors";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign in",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = params.next ? safeRedirectPath(params.next, "/dashboard") : undefined;

  let initialNotice: string | null = null;
  if (!isSupabaseConfigured() || params.error === "config_required") {
    initialNotice = AUTH_MESSAGES.configRequired;
  } else if (params.error === "auth_failed") {
    initialNotice = "Authentication could not be completed. Please try signing in again.";
  } else if (params.error === "session_expired") {
    initialNotice = "Your session has expired. Please sign in again to continue.";
  }

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to your TeamBoard workspace to continue."
      footer={
        <>
          New to TeamBoard?{" "}
          <Link
            href={nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : "/signup"}
            className="font-semibold text-violet-600 hover:text-violet-700 hover:underline dark:text-violet-400 dark:hover:text-violet-300"
          >
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm nextPath={nextPath} initialNotice={initialNotice} />
    </AuthCard>
  );
}
