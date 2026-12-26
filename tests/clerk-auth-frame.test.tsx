import * as React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockReplace = vi.fn();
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
  useAuth: () => mockAuthState,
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
  ClerkLoadingPlaceholder,
  ClerkSignInClient,
  ClerkSignUpClient,
} from "@/components/auth/clerk-auth-frame";

describe("ClerkAuthFrame fallback & redirect behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = { isLoaded: true, isSignedIn: false };
    mockClerkStatus = "ready";
    mockClerkLoaded = true;
    mockSearchRedirect = null;
  });

  afterEach(() => {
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

  it("redirects immediately with visible status card when user already has an active Clerk session", () => {
    mockAuthState = { isLoaded: true, isSignedIn: true };
    mockSearchRedirect = "/analytics";
    render(<ClerkSignInClient />);

    expect(mockReplace).toHaveBeenCalledWith("/analytics");
    expect(
      screen.getByText("Session verified — opening dashboard"),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Continue to Dashboard/i })
        .getAttribute("href"),
    ).toBe("/analytics");
  });
});
