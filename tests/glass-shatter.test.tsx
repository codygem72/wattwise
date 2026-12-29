import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NoirAgenticLanding } from "@/components/landing/noir-agentic-landing";
import {
  GlassShatterProvider,
  SHATTER_CLEANUP_BUFFER_MS,
  SHATTER_CRACK_DURATION_MS,
  SHATTER_FALL_DURATION_MS,
  SHATTER_WAVE_SPREAD_MS,
  generateGlassShards,
} from "@/components/shared/glass-shatter";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  mockPush.mockReset();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("GlassShatter", () => {
  it("generates 30 to 45 sharp irregular triangular and polygonal shards from the impact origin", () => {
    const geometry = generateGlassShards(1280, 800, 920, 48, 12345);

    expect(geometry.shards.length).toBeGreaterThanOrEqual(30);
    expect(geometry.shards.length).toBeLessThanOrEqual(45);
    expect(geometry.cracks.length).toBeGreaterThanOrEqual(25);

    const rings = new Set(geometry.shards.map((s) => s.ring));
    expect(rings).toEqual(new Set([0, 1, 2, 3]));

    const hasTriangles = geometry.shards.some((s) => s.points.length === 3);
    expect(hasTriangles).toBe(true);

    const anyStartsAtOrigin = geometry.cracks.some((c) =>
      c.d.startsWith("M 920 48"),
    );
    expect(anyStartsAtOrigin).toBe(true);
  });

  it("shatters from DISPATCH / INITIATE ACCESS / OPEN WORKSPACE, navigates behind shards, and supports back button", () => {
    render(
      <GlassShatterProvider>
        <div id="wattwise-shatter-stage">
          <NoirAgenticLanding isAuthenticated={false} />
        </div>
      </GlassShatterProvider>,
    );

    const heroCta = screen.getByRole("link", { name: /INITIATE ACCESS/i });
    fireEvent.click(heroCta, { clientX: 412, clientY: 318 });

    const overlay = screen.getByTestId("glass-shatter-overlay");
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveClass("pointer-events-none");

    const shards = screen.getAllByTestId("glass-shard");
    expect(shards.length).toBeGreaterThanOrEqual(30);
    expect(shards.length).toBeLessThanOrEqual(45);

    expect(screen.getByTestId("glass-crack-svg")).toBeInTheDocument();

    // Advances past the ~90ms rAF warm-up so the next page loads behind the glass
    act(() => {
      vi.advanceTimersByTime(160);
    });
    expect(mockPush).toHaveBeenCalledWith("/login");

    // Browser Back button immediately dismisses any active shatter
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(
      screen.queryByTestId("glass-shatter-overlay"),
    ).not.toBeInTheDocument();

    // Authenticated OPEN WORKSPACE shatters cleanly and clears automatically after 1.5s
    cleanup();
    render(
      <GlassShatterProvider>
        <div id="wattwise-shatter-stage">
          <NoirAgenticLanding isAuthenticated={true} />
        </div>
      </GlassShatterProvider>,
    );

    const workspaceCta = screen.getByRole("link", { name: /OPEN WORKSPACE/i });
    fireEvent.click(workspaceCta, { clientX: 300, clientY: 280 });
    expect(screen.getByTestId("glass-shatter-overlay")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(160);
    });
    expect(mockPush).toHaveBeenCalledWith("/dashboard");

    act(() => {
      vi.advanceTimersByTime(
        SHATTER_CRACK_DURATION_MS +
          SHATTER_WAVE_SPREAD_MS +
          SHATTER_FALL_DURATION_MS +
          SHATTER_CLEANUP_BUFFER_MS +
          250,
      );
    });
    expect(
      screen.queryByTestId("glass-shatter-overlay"),
    ).not.toBeInTheDocument();
  });

  it("shows a calm transition without shattering when prefers-reduced-motion is enabled or disabled", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <GlassShatterProvider>
        <div id="wattwise-shatter-stage">
          <NoirAgenticLanding isAuthenticated={false} />
        </div>
      </GlassShatterProvider>,
    );

    fireEvent.click(screen.getByRole("link", { name: /DISPATCH/i }));
    expect(
      screen.queryByTestId("glass-shatter-overlay"),
    ).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();

    cleanup();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(
      <GlassShatterProvider enabled={false}>
        <div id="wattwise-shatter-stage">
          <NoirAgenticLanding isAuthenticated={false} />
        </div>
      </GlassShatterProvider>,
    );

    fireEvent.click(screen.getByRole("link", { name: /DISPATCH/i }));
    expect(
      screen.queryByTestId("glass-shatter-overlay"),
    ).not.toBeInTheDocument();
  });
});
