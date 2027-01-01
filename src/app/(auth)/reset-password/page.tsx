import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { getCurrentUser } from "@/features/auth/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset password",
};

export default async function ResetPasswordPage() {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=config_required");
  }

  const user = await getCurrentUser();
  if (!user) {
    redirect("/forgot-password?error=invalid_link");
  }

  return (
    <AuthCard
      title="Set a new password"
      description="Choose a strong password for your TeamBoard account."
      footer={
        <Link
          href="/dashboard"
          className="font-semibold text-violet-600 hover:text-violet-700 hover:underline dark:text-violet-400 dark:hover:text-violet-300"
        >
          Cancel and return to dashboard
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthCard>
  );
}
