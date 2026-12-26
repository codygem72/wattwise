import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const session = await getCurrentUser();
  if (session.user) {
    redirect("/dashboard");
  }

  return (
    <AuthCard
      title="Create your WattWise account"
      description="Track electricity consumption, detect anomalies, and configure tariffs."
      configured={session.configured}
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-[var(--ww-accent)] hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm configured={session.configured} />
    </AuthCard>
  );
}
