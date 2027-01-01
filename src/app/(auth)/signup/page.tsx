import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/features/auth/components/auth-card";
import { SignupForm } from "@/features/auth/components/signup-form";
import { AUTH_MESSAGES } from "@/features/auth/errors";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Create account",
};

interface SignupPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const nextPath = params.next ? safeRedirectPath(params.next, "/dashboard") : undefined;
  const initialNotice = !isSupabaseConfigured() ? AUTH_MESSAGES.configRequired : null;

  return (
    <AuthCard
      title="Create your account"
      description="Start managing projects and collaborating with your team."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
            className="font-semibold text-violet-600 hover:text-violet-700 hover:underline dark:text-violet-400 dark:hover:text-violet-300"
          >
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm nextPath={nextPath} initialNotice={initialNotice} />
    </AuthCard>
  );
}
