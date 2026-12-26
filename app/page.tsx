import { NoirAgenticLanding } from "@/components/landing/noir-agentic-landing";
import { getFastAuthSummary } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getFastAuthSummary();

  return (
    <NoirAgenticLanding
      isAuthenticated={Boolean(session.userId)}
      userEmail={session.email}
    />
  );
}
