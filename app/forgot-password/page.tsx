import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function ForgotPasswordPage() {
  const configured = isSupabaseConfigured();

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your account email and we will send you a recovery link."
      configured={configured}
      footer={
        <Link
          href="/login"
          className="font-medium text-[var(--ww-accent)] hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm configured={configured} />
    </AuthCard>
  );
}
