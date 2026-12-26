import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth/session";
import { sanitizeRedirectPath } from "@/lib/validation/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  const params = await searchParams;
  const session = await getCurrentUser();
  const redirectTo = sanitizeRedirectPath(params.redirectTo, "/dashboard");

  if (session.user) {
    redirect(redirectTo);
  }

  return (
    <AuthCard
      title="Sign in to WattWise"
      description="Access your electricity bills, analytics, and account settings."
      configured={session.configured}
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-medium text-[var(--ww-accent)] hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <LoginForm
        configured={session.configured}
        redirectTo={redirectTo}
        initialError={params.error ?? null}
      />
    </AuthCard>
  );
}
