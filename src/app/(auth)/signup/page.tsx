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
      title="Create your TeamBoard account"
      description="Your email stays private and is managed securely by Supabase Auth."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
            className="font-medium text-[var(--primary)] hover:underline"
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
