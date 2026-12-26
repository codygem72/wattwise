// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("Clerk authentication and Third-Party Auth RLS migration", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("fails closed in proxy() when Clerk credentials are missing", async () => {
    vi.doMock("@/lib/auth/clerk-config", () => ({
      isClerkConfigured: () => false,
      isClerkPublicConfigured: () => false,
    }));

    const { proxy } = await import("@/proxy");
    const res = await proxy(
      new NextRequest("http://localhost:3000/dashboard?tab=1"),
      {},
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?redirectTo=%2Fdashboard%3Ftab%3D1",
    );
  });

  it("authenticates getCurrentUser via Clerk auth() and passes Clerk JWT to Supabase client", async () => {
    const mockCreateServerSupabaseClient = vi.fn().mockResolvedValue({});

    vi.doMock("@/lib/auth/clerk-config", () => ({
      isClerkConfigured: () => true,
      isClerkPublicConfigured: () => true,
    }));
    vi.doMock("@/lib/supabase/config", () => ({
      getSupabasePublicConfig: () => ({
        url: "https://example.supabase.co",
        anonKey: "anon-key",
      }),
      isSupabaseConfigured: () => true,
      getSupabaseServiceConfig: () => null,
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createServerSupabaseClient: mockCreateServerSupabaseClient,
      createServiceRoleSupabaseClient: vi.fn(),
    }));
    vi.doMock("@clerk/nextjs/server", () => ({
      auth: async () => ({
        userId: "user_2clerkSampleId123",
        getToken: async () => "clerk-jwt-token",
      }),
      currentUser: async () => ({
        primaryEmailAddress: { emailAddress: "clerkuser@example.com" },
        emailAddresses: [{ emailAddress: "clerkuser@example.com" }],
        fullName: "Clerk User",
        firstName: "Clerk",
      }),
      clerkMiddleware: () => vi.fn(),
    }));

    const { getCurrentUser } = await import("@/lib/auth/session");
    const session = await getCurrentUser();

    expect(session.configured).toBe(true);
    expect(session.user?.id).toBe("user_2clerkSampleId123");
    expect(session.user?.email).toBe("clerkuser@example.com");
    expect(mockCreateServerSupabaseClient).toHaveBeenCalledWith(
      "clerk-jwt-token",
    );
  });

  it("uses fast local auth summary on public/login routes without calling currentUser() or Supabase", async () => {
    const mockCurrentUser = vi.fn();
    const mockGetToken = vi.fn();
    const mockCreateServerSupabaseClient = vi.fn();

    vi.doMock("@/lib/auth/clerk-config", () => ({
      isClerkConfigured: () => true,
      isClerkPublicConfigured: () => true,
    }));
    vi.doMock("@/lib/supabase/config", () => ({
      getSupabasePublicConfig: () => ({
        url: "https://example.supabase.co",
        anonKey: "anon-key",
      }),
      isSupabaseConfigured: () => true,
      getSupabaseServiceConfig: () => null,
    }));
    vi.doMock("@/lib/supabase/server", () => ({
      createServerSupabaseClient: mockCreateServerSupabaseClient,
      createServiceRoleSupabaseClient: vi.fn(),
    }));
    vi.doMock("@clerk/nextjs/server", () => ({
      auth: async () => ({
        userId: "user_fast123",
        sessionClaims: { email: "fast@example.com" },
        getToken: mockGetToken,
      }),
      currentUser: mockCurrentUser,
      clerkMiddleware: () => vi.fn(),
    }));

    const { getFastAuthSummary } = await import("@/lib/auth/session");
    const summary = await getFastAuthSummary();

    expect(summary).toEqual({
      configured: true,
      userId: "user_fast123",
      email: "fast@example.com",
    });
    expect(mockCurrentUser).not.toHaveBeenCalled();
    expect(mockGetToken).not.toHaveBeenCalled();
    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();
  });

  it("migrates all user_id columns to text and enforces (auth.jwt() ->> 'sub') RLS", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/202612260009_clerk_third_party_auth.sql",
      ),
      "utf8",
    );

    expect(sql).toContain("ALTER TABLE public.profiles ALTER COLUMN id TYPE text");
    expect(sql).toContain("ALTER TABLE public.bills ALTER COLUMN user_id TYPE text");
    expect(sql).toContain("ALTER TABLE public.api_keys ALTER COLUMN user_id TYPE text");
    expect(sql).toContain("(auth.jwt() ->> 'sub') = user_id");
    expect(sql).toContain("(auth.jwt() ->> 'sub') = id");
    expect(sql).toContain("bucket_id = 'bill-documents'");
  });
});
