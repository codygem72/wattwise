import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoirAgenticLanding } from "@/components/landing/noir-agentic-landing";

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: originalMatchMedia,
  });
  vi.restoreAllMocks();
});

describe("NoirAgenticLanding", () => {
  it("renders Noir & Crimson hero, interactive layer inspector, matrix filters, and Go live HUD", () => {
    render(<NoirAgenticLanding isAuthenticated={false} />);

    expect(screen.getByText("Power, decoded.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "WATTWISE." })).toBeTruthy();
    expect(
      screen.getByText("WattWise — 6-Layer Energy Intelligence Stack"),
    ).toBeTruthy();

    // Clicking a layer tab updates the inspected panel
    fireEvent.click(screen.getByRole("tab", { name: "L4: Anomaly Rules" }));
    expect(
      screen.getByText("Explainable Spike, Baseline & Missing-Cycle Alerts"),
    ).toBeTruthy();

    // Clicking Go live completes all 64 build layers immediately
    fireEvent.click(screen.getByRole("button", { name: /go live/i }));
    expect(screen.getByText("64 / 64")).toBeTruthy();
  });

  it("shows completed state immediately under prefers-reduced-motion", () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    });

    render(<NoirAgenticLanding isAuthenticated userEmail="user@example.com" />);

    expect(screen.getByText("64 / 64")).toBeTruthy();
    expect(screen.getByRole("link", { name: /open workspace/i })).toBeTruthy();
  });
});
