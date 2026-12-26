import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Profile } from "@/types/database";
import {
  updateProfileSchema,
  type UpdateProfileInput,
} from "@/lib/validation/auth";

export const DEFAULT_PROFILE_CURRENCY = "INR";
export const DEFAULT_PROFILE_TIMEZONE = "UTC";

/**
 * Fetches the authenticated user's profile. If no profile row exists yet
 * (for example, when an auth user predates the signup trigger), inserts a default
 * row owned by userId under RLS.
 */
export async function getOwnProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch profile: ${error.message}`);
  }

  if (data) {
    return data;
  }

  const { data: created, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: userId,
      preferred_currency: DEFAULT_PROFILE_CURRENCY,
      timezone: DEFAULT_PROFILE_TIMEZONE,
    })
    .select("*")
    .single();

  if (insertError || !created) {
    throw new Error(
      `Failed to initialize profile: ${insertError?.message ?? "unknown error"}`,
    );
  }

  return created;
}

/**
 * Validates and updates only the authenticated user's own profile record.
 */
export async function updateOwnProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  rawInput: UpdateProfileInput,
): Promise<Profile> {
  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((issue) => issue.message).join("; "),
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.display_name ?? null,
      preferred_currency: parsed.data.preferred_currency,
      timezone: parsed.data.timezone,
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(
      `Failed to update profile: ${error?.message ?? "profile not found"}`,
    );
  }

  return data;
}
