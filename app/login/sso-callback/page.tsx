import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

export const dynamic = "force-dynamic";

export default function SsoCallbackPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
      <div className="text-center text-sm text-[var(--ww-text-muted)]">
        Completing sign-in...
      </div>
      <AuthenticateWithRedirectCallback />
    </div>
  );
}
