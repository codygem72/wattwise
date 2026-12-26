import { AppShell } from "@/components/layout/app-shell";
import { LoadingState } from "@/components/shared/state-views";

export default function ProtectedLoading() {
  return (
    <AppShell
      pageTitle="Loading..."
      pageSubtitle="Preparing your energy workspace"
      sessionLoading
    >
      <LoadingState
        label="Loading section..."
        description="Fetching your latest verified records."
        rows={4}
      />
    </AppShell>
  );
}
