import * as React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockReplace = vi.fn();
const mockGetToken = vi.fn<() => Promise<string | null>>();
const mockSignOut = vi.fn<() => Promise<void>>();
let mockAuthState = { isLoaded: true, isSignedIn: false };
let mockClerkStatus: "loading" | "ready" | "error" = "ready";
let mockClerkLoaded = true;
let mockSearchRedirect: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => ({
    get: (key: string) => (key === "redirectTo" ? mockSearchRedirect : null),
  }),
}));

vi.mock("@clerk/nextjs", () => ({
  ClerkLoading: ({ children }: { children: React.ReactNode }) =>
    mockClerkStatus === "loading" ? <>{children}</> : null,
  ClerkLoaded: ({ children }: { children: React.ReactNode }) =>
    mockClerkLoaded && mockClerkStatus === "ready" ? <>{children}</> : null,
  ClerkFailed: ({ children }: { children: React.ReactNode }) =>
    mockClerkStatus === "error" ? <>{children}</> : null,
  useAuth: () => ({
    ...mockAuthState,
    getToken: mockGetToken,
  }),
  useClerk: () => ({
    signOut: mockSignOut,
  }),
  SignIn: ({
    fallback,
    fallbackRedirectUrl,
  }: {
    fallback?: React.ReactNode;
    fallbackRedirectUrl?: string;
  }) => (
    <div data-testid="clerk-signin-stub" data-redirect={fallbackRedirectUrl}>
      {fallback}
    </div>
  ),
  SignUp: ({ fallback }: { fallback?: React.ReactNode }) => (
    <div data-testid="clerk-signup-stub">{fallback}</div>
  ),
}));

import {
  AUTH_REDIRECT_STATE_KEY,
  ClerkLoadingPlaceholder,
  ClerkSignInClient,
  ClerkSignUpClient,
} from "@/components/auth/clerk-auth-frame";

describe("ClerkAuthFrame fallback & redirect behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockAuthState = { isLoaded: true, isSignedIn: false };
    mockClerkStatus = "ready";
    mockClerkLoaded = true;
    mockSearchRedirect = null;
    mockGetToken.mockResolvedValue("fresh-clerk-jwt");
    mockSignOut.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("keeps fallback skeleton visible after clerk-js loads while @clerk/ui mounts", () => {
    mockClerkStatus = "ready";
    mockClerkLoaded = true;
    render(<ClerkSignInClient />);

    expect(screen.getByTestId("clerk-signin-stub")).toBeTruthy();
    expect(screen.getByText("Preparing secure sign-in...")).toBeTruthy();
  });

  it("renders Safari troubleshooting & reload notice when Clerk fails to initialize", () => {
    mockClerkStatus = "error";
    mockClerkLoaded = false;
    render(<ClerkSignUpClient />);

    expect(
      screen.getByText("Unable to load Clerk sign-in widget"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reload page" })).toBeTruthy();
  });

  it("surfaces Safari privacy shield hint after 2.5s if Clerk UI is stalled", () => {
    vi.useFakeTimers();
    render(<ClerkLoadingPlaceholder />);

    expect(screen.queryByRole("button", { name: "Reload page" })).toBeNull();

    act(() => {
      vi.advanceTimersByTime(2600);
    });

    expect(screen.getByRole("button", { name: "Reload page" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to home" })).toBeTruthy();
  });

  it("syncs fresh session token via getToken() before redirecting signed-in users", async () => {
    mockAuthState = { isLoaded: true, isSignedIn: true };
    mockSearchRedirect = "/analytics";
    render(<ClerkSignInClient />);

    await waitFor(() => {
      expect(mockGetToken).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith("/analytics");
    });

    expect(
      screen.getByText("Session verified — opening dashboard"),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Continue to Dashboard/i })
        .getAttribute("href"),
    ).toBe("/analytics");
  });

  it("breaks infinite /login <-> /dashboard bounce loops and allows clean session reset", async () => {
    mockAuthState = { isLoaded: true, isSignedIn: true };
    mockSearchRedirect = "/dashboard";
    window.sessionStorage.setItem(
      AUTH_REDIRECT_STATE_KEY,
      JSON.stringify({ ts: Date.now(), count: 1 }),
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    render(<ClerkSignInClient />);

    expect(
      screen.getByText("Browser session needs a fresh sign-in"),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: /Reset & Sign In Fresh/i }),
    );

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });
});
