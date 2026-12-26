import { NoirAgenticLanding } from "@/components/landing/noir-agentic-landing";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getCurrentUser();

  return (
    <NoirAgenticLanding
      isAuthenticated={Boolean(session.user)}
      userEmail={session.user?.email ?? null}
    />
  );
}
