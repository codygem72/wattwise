import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  THEME_STORAGE_KEY,
  ThemeProvider,
  ThemeSelector,
  ThemeToggle,
} from "@/components/theme/theme-provider";

describe("ThemeProvider, ThemeToggle, and ThemeSelector", () => {
  it("defaults to light (soft ivory) and toggles cleanly to dark (midnight black)", () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    document.documentElement.dataset.theme = "light";

    render(
      <ThemeProvider>
        <ThemeToggle />
        <ThemeSelector />
      </ThemeProvider>,
    );

    expect(document.documentElement.dataset.theme).toBe("light");

    const toggle = screen.getByRole("button", { name: "Switch to dark theme" });
    fireEvent.click(toggle);

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    const lightRadio = screen.getByRole("radio", { name: /Light · Soft Ivory/i });
    fireEvent.click(lightRadio);

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("invokes View Transitions ink-wipe animation when document.startViewTransition is supported", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    document.documentElement.dataset.theme = "light";

    const animateSpy = vi.fn();
    Object.defineProperty(document.documentElement, "animate", {
      configurable: true,
      value: animateSpy,
    });

    const startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return { ready: Promise.resolve() };
    });
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: startViewTransition,
    });

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Instant second click back to light while transition is running
    fireEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));

    expect(startViewTransition).toHaveBeenCalledTimes(2);
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
