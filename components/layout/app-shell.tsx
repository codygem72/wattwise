"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Bot,
  FileText,
  Home,
  LayoutDashboard,
  Menu,
  Receipt,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { AUTH_REDIRECT_STATE_KEY } from "@/components/auth/clerk-auth-frame";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { TextDecode } from "@/components/ui/motion";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/types";

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: "Dashboard", href: "/dashboard", iconName: "layout-dashboard" },
  { label: "Bills", href: "/bills", iconName: "receipt" },
  { label: "Analytics", href: "/analytics", iconName: "bar-chart-3" },
  { label: "Anomalies", href: "/anomalies", iconName: "alert-triangle" },
  { label: "AI Assistant", href: "/assistant", iconName: "bot" },
  { label: "Forecast", href: "/forecast", iconName: "trending-up" },
  { label: "Tariffs", href: "/tariffs", iconName: "sliders-horizontal" },
  { label: "Reports", href: "/reports", iconName: "file-text" },
  { label: "Settings", href: "/settings", iconName: "settings" },
];

function NavIcon({ name }: { name: NavItem["iconName"] }) {
  const className = "h-4 w-4 shrink-0";
  switch (name) {
    case "layout-dashboard":
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case "receipt":
      return <Receipt className={className} aria-hidden="true" />;
    case "bar-chart-3":
      return <BarChart3 className={className} aria-hidden="true" />;
    case "alert-triangle":
      return <AlertTriangle className={className} aria-hidden="true" />;
    case "bot":
      return <Bot className={className} aria-hidden="true" />;
    case "trending-up":
      return <TrendingUp className={className} aria-hidden="true" />;
    case "sliders-horizontal":
      return <SlidersHorizontal className={className} aria-hidden="true" />;
    case "file-text":
      return <FileText className={className} aria-hidden="true" />;
    case "settings":
      return <Settings className={className} aria-hidden="true" />;
  }
}

export interface AppShellProps {
  children: React.ReactNode;
  activeHref?: string;
  pageTitle?: string;
  pageSubtitle?: string;
  userEmail?: string | null;
  sessionLoading?: boolean;
}

/**
 * Responsive application shell with desktop sidebar, mobile navigation drawer,
 * and keyboard-accessible focus/Escape handling.
 */
export function AppShell({
  children,
  activeHref,
  pageTitle = "WattWise",
  pageSubtitle = "Electricity bill analysis and consumption anomaly detection",
  userEmail = null,
  sessionLoading = false,
}: AppShellProps) {
  const pathname = usePathname();
  const currentHref = activeHref ?? pathname ?? "/dashboard";
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const toggleButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    try {
      window.sessionStorage.removeItem(AUTH_REDIRECT_STATE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  React.useEffect(() => {
    if (!mobileNavOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
        toggleButtonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileNavOpen]);

  const renderNavList = (onNavigate?: () => void) => (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1">
      {PRIMARY_NAV_ITEMS.map((item) => {
        const isActive =
          currentHref === item.href ||
          (item.href !== "/" && currentHref.startsWith(`${item.href}/`));

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
              isActive
                ? "border border-[#08090B]/15 bg-[var(--primary)] font-semibold text-[var(--primary-foreground)] shadow-sm"
                : "text-[var(--ww-text-muted)] hover:bg-[var(--ww-surface-elevated)] hover:text-[var(--ww-text)]",
            )}
          >
            <NavIcon name={item.iconName} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--background)] text-[var(--foreground)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--primary-foreground)]"
      >
        Skip to main content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-[var(--border)] bg-[var(--ww-surface)] lg:flex lg:flex-col">
          <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border)] px-5">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[#08090B] text-[#CDF22B]">
                <Zap className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight text-[var(--ww-text)]">
                WattWise
              </span>
            </Link>
          </div>
          <div className="ww-rubber-scroll flex-1 overflow-y-auto px-3 py-4">
            {renderNavList()}
          </div>
          <div className="border-t border-[var(--border)] p-4">
            <Link
              href="/"
              className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--ww-text-muted)] transition-colors hover:bg-[var(--ww-surface-hover)] hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Main website</span>
            </Link>
            {userEmail ? (
              <div className="space-y-3">
                <p
                  className="truncate text-xs text-[var(--ww-text-muted)]"
                  title={userEmail}
                >
                  Signed in as{" "}
                  <span className="font-medium text-[var(--ww-text)]">
                    {userEmail}
                  </span>
                </p>
                <SignOutButton
                  variant="secondary"
                  size="sm"
                  className="w-full justify-start"
                />
              </div>
            ) : sessionLoading ? (
              <p className="text-xs text-[var(--ww-text-muted)]">
                Loading account...
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center justify-center rounded-md bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] hover:bg-[var(--ww-lime-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  Sign in
                </Link>
              </div>
            )}
          </div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--ww-surface)]/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                ref={toggleButtonRef}
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label={
                  mobileNavOpen ? "Close navigation menu" : "Open navigation menu"
                }
                aria-expanded={mobileNavOpen}
                aria-controls="mobile-navigation"
                onClick={() => setMobileNavOpen((open) => !open)}
              >
                {mobileNavOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </Button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold tracking-tight text-[var(--ww-text)] sm:text-xl">
                  <TextDecode text={pageTitle} />
                </h1>
                <p className="hidden truncate text-xs text-[var(--ww-text-muted)] sm:block">
                  {pageSubtitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/"
                aria-label="Back to main website"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-2.5 text-xs font-medium text-[var(--ww-text-muted)] transition-colors hover:bg-[var(--ww-surface-hover)] hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Main website</span>
              </Link>
              <ThemeToggle />
              {userEmail ? (
                <SignOutButton
                  variant="outline"
                  size="sm"
                  className="lg:hidden"
                />
              ) : sessionLoading ? null : (
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center justify-center rounded-md border border-[var(--border)] px-3 text-xs font-medium text-[var(--ww-text)] hover:bg-[var(--ww-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </header>

          {/* Mobile Navigation Drawer */}
          {mobileNavOpen ? (
            <div
              id="mobile-navigation"
              className="ww-drawer-enter ww-rubber-scroll max-h-[75vh] overflow-y-auto border-b border-[var(--border)] bg-[var(--ww-surface)] px-4 py-3 lg:hidden"
            >
              {renderNavList(() => setMobileNavOpen(false))}
              <div className="mt-3 border-t border-[var(--border)] pt-3">
                <Link
                  href="/"
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--ww-text-muted)] transition-colors hover:bg-[var(--ww-surface-hover)] hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Main website</span>
                </Link>
              </div>
            </div>
          ) : null}

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
