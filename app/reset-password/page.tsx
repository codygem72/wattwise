import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const session = await getCurrentUser();

  return (
    <AuthCard
      title="Choose a new password"
      description="Set a strong password of at least 8 characters for your WattWise account."
      configured={session.configured}
      footer={
        <Link
          href="/login"
          className="font-medium text-[var(--ww-accent)] hover:underline"
        >
          Return to sign in
        </Link>
      }
    >
      {!session.user && session.configured ? (
        <div className="space-y-3 text-sm text-[var(--ww-text-muted)]">
          <p>
            Open the password recovery link sent to your email address to
            verify your session before setting a new password.
          </p>
          <Link
            href="/forgot-password"
            className="inline-block font-medium text-[var(--ww-accent)] hover:underline"
          >
            Request a new recovery link
          </Link>
        </div>
      ) : (
        <ResetPasswordForm configured={session.configured} />
      )}
    </AuthCard>
  );
}
