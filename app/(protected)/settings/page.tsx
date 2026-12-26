import { LogOut } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { ApiKeysManager } from "@/components/settings/api-keys-manager";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { ErrorState } from "@/components/shared/state-views";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getOwnProfile } from "@/lib/auth/profile-service";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  listUserApiKeys,
  type SanitizedApiKey,
} from "@/lib/security/api-key-service";

export default async function SettingsPage() {
  const { user, supabase } = await requireAuthenticatedUser("/settings");

  let initialKeys: SanitizedApiKey[] = [];
  let apiKeysError: string | null = null;

  const [profileResult, keysResult] = await Promise.all([
    getOwnProfile(supabase, user.id)
      .then((data) => ({ data, error: null as string | null }))
      .catch((err: unknown) => ({
        data: null,
        error:
          err instanceof Error
            ? err.message
            : "Unable to load profile from Supabase.",
      })),
    listUserApiKeys(supabase, user.id).catch(() => null),
  ]);

  const profile = profileResult.data;
  const profileError = profileResult.error;

  if (keysResult) {
    initialKeys = keysResult;
  } else {
    apiKeysError =
      "Unable to load API keys. Ensure the api_keys migration is applied.";
  }

  return (
    <AppShell
      activeHref="/settings"
      pageTitle="Settings"
      pageSubtitle="Manage your profile, preferences, external API keys, and session"
      userEmail={user.email ?? null}
    >
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Profile &amp; preferences</CardTitle>
            <CardDescription>
              Preferences apply to your account only. Every bill and tariff
              still stores its currency explicitly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {profile ? (
              <ProfileSettingsForm
                email={user.email ?? null}
                initialProfile={profile}
              />
            ) : (
              <ErrorState
                description={
                  profileError ??
                  "Unable to load profile from Supabase. Ensure Clerk + Supabase Third-Party Auth and database migrations are configured."
                }
              />
            )}
          </CardContent>
        </Card>

        <ApiKeysManager
          initialKeys={initialKeys}
          initialError={apiKeysError}
        />

        <Card>
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--ww-text)]">
                Session
              </h2>
              <p className="text-sm text-[var(--ww-text-muted)]">
                Sign out of WattWise on this browser.
              </p>
            </div>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="outline">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
