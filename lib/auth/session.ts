import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { apiErrorResponse } from "@/lib/api/error";
import { isClerkConfigured } from "@/lib/auth/clerk-config";
import {
  ApiKeyConfigError,
  verifyBearerApiKey,
} from "@/lib/security/api-key-service";
import {
  getSupabasePublicConfig,
  getSupabaseServiceConfig,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";
import type { ApiKeyScope } from "@/lib/validation/api-keys";
import type { Database } from "@/types/database";

export interface AuthSessionResult {
  configured: boolean;
  user: User | null;
  supabase: SupabaseClient<Database> | null;
}

export interface ApiAuthOptions {
  allowApiKey?: boolean;
  requiredScope?: ApiKeyScope;
}

export type AuthenticatedApiContext =
  | {
      ok: true;
      authMethod: "session" | "api_key";
      user: User;
      supabase: SupabaseClient<Database>;
      apiKeyId?: string;
      scopes?: string[];
    }
  | { ok: false; response: NextResponse };

const FORBIDDEN_QUERY_TOKEN_PARAMS = [
  "api_key",
  "apiKey",
  "access_token",
  "token",
] as const;

/**
 * Reads the current authenticated Clerk user and creates a Clerk-JWT-scoped
 * Supabase client for Third-Party Auth RLS enforcement.
 * Deduplicated per server render pass via React cache().
 */
export const getCurrentUser = cache(async (): Promise<AuthSessionResult> => {
  const publicConfig = getSupabasePublicConfig();
  if (!publicConfig || !isSupabaseConfigured() || !isClerkConfigured()) {
    return { configured: false, user: null, supabase: null };
  }

  try {
    const clerkAuth = await auth();
    if (!clerkAuth.userId) {
      return { configured: true, user: null, supabase: null };
    }

    const [clerkToken, clerkUser] = await Promise.all([
      clerkAuth.getToken().catch(() => null),
      currentUser().catch(() => null),
    ]);

    if (!clerkToken) {
      return { configured: true, user: null, supabase: null };
    }

    const supabase = await createServerSupabaseClient(clerkToken);
    const primaryEmail =
      clerkUser?.primaryEmailAddress?.emailAddress ??
      clerkUser?.emailAddresses?.[0]?.emailAddress;

    const user = {
      id: clerkAuth.userId,
      email: primaryEmail,
      user_metadata: {
        display_name: clerkUser?.fullName ?? clerkUser?.firstName ?? undefined,
      },
      app_metadata: {},
      aud: "authenticated",
      created_at: "",
    } as User;

    return { configured: true, user, supabase };
  } catch {
    return { configured: true, user: null, supabase: null };
  }
});

/**
 * Enforces an authenticated user in Server Components / protected layouts.
 * Redirects to /login when unauthenticated or when Clerk/Supabase is not configured.
 */
export async function requireAuthenticatedUser(redirectTo?: string): Promise<{
  user: User;
  supabase: SupabaseClient<Database>;
}> {
  const session = await getCurrentUser();
  if (!session.configured || !session.user || !session.supabase) {
    const loginUrl = redirectTo
      ? `/login?redirectTo=${encodeURIComponent(redirectTo)}`
      : "/login";
    redirect(loginUrl);
  }

  return { user: session.user, supabase: session.supabase };
}

/**
 * Authenticates API Route Handler requests via Clerk web session or Bearer API key.
 * Rejects query-parameter credentials, verifies HMAC hash/revocation/expiry/scopes/rate-limits,
 * and ensures API key management remains session-only when `allowApiKey` is false.
 */
export async function getAuthenticatedApiContext(
  request?: NextRequest,
  options?: ApiAuthOptions,
): Promise<AuthenticatedApiContext> {
  if (request) {
    const sp = request.nextUrl.searchParams;
    if (FORBIDDEN_QUERY_TOKEN_PARAMS.some((key) => sp.has(key))) {
      return {
        ok: false,
        response: apiErrorResponse(
          "QUERY_AUTH_FORBIDDEN",
          "API keys are not accepted in URL query parameters. Send Authorization: Bearer <key> instead.",
          401,
        ),
      };
    }

    const authHeader = request.headers.get("authorization");
    if (authHeader !== null) {
      const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      if (!match) {
        return {
          ok: false,
          response: apiErrorResponse(
            "INVALID_AUTH_HEADER",
            "Authorization header must use Bearer token format.",
            401,
          ),
        };
      }

      if (!options?.allowApiKey) {
        return {
          ok: false,
          response: apiErrorResponse(
            "SESSION_REQUIRED",
            "This endpoint requires an authenticated web session; API keys are not permitted.",
            403,
          ),
        };
      }

      if (!getSupabaseServiceConfig()) {
        return {
          ok: false,
          response: apiErrorResponse(
            "SERVICE_UNAVAILABLE",
            "External API key authentication service is not configured.",
            503,
          ),
        };
      }

      try {
        const serviceSupabase = createServiceRoleSupabaseClient();
        const verified = await verifyBearerApiKey(serviceSupabase, match[1], {
          requiredScope: options.requiredScope,
        });

        if (!verified.ok) {
          return {
            ok: false,
            response: apiErrorResponse(
              verified.code,
              verified.message,
              verified.status,
              verified.retryAfterSeconds
                ? {
                    headers: {
                      "Retry-After": String(verified.retryAfterSeconds),
                    },
                  }
                : undefined,
            ),
          };
        }

        return {
          ok: true,
          authMethod: "api_key",
          user: { id: verified.userId } as User,
          supabase: serviceSupabase,
          apiKeyId: verified.apiKeyId,
          scopes: verified.scopes,
        };
      } catch (err) {
        if (err instanceof ApiKeyConfigError) {
          return {
            ok: false,
            response: apiErrorResponse(
              "SERVICE_UNAVAILABLE",
              "API key verification configuration is incomplete.",
              503,
            ),
          };
        }
        return {
          ok: false,
          response: apiErrorResponse(
            "AUTH_ERROR",
            "Unable to verify API key right now.",
            500,
          ),
        };
      }
    }
  }

  const session = await getCurrentUser();

  if (!session.configured) {
    return {
      ok: false,
      response: apiErrorResponse(
        "SERVICE_UNAVAILABLE",
        "Authentication service is not configured.",
        503,
      ),
    };
  }

  if (!session.user || !session.supabase) {
    return {
      ok: false,
      response: apiErrorResponse(
        "UNAUTHORIZED",
        "Authentication required.",
        401,
      ),
    };
  }

  return {
    ok: true,
    authMethod: "session",
    user: session.user,
    supabase: session.supabase,
  };
}
