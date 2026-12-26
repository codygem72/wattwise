"use client";

import * as React from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { useTheme } from "@/components/theme/theme-provider";

export function ClerkThemedProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();

  if (!enabled) {
    return <>{children}</>;
  }

  const isDark = theme === "dark";

  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      afterSignOutUrl="/login"
      appearance={{
        variables: isDark
          ? {
              colorPrimary: "#EF233C",
              colorBackground: "#0B0C0F",
              colorForeground: "#F5F5F7",
              colorMutedForeground: "#8A8F98",
              colorInput: "#050506",
              colorInputForeground: "#F5F5F7",
              colorNeutral: "#F5F5F7",
              borderRadius: "0.75rem",
            }
          : {
              colorPrimary: "#EF233C",
              colorBackground: "#FFFFFF",
              colorForeground: "#08090B",
              colorMutedForeground: "#555760",
              colorInput: "#FAF8F3",
              colorInputForeground: "#08090B",
              colorNeutral: "#08090B",
              borderRadius: "0.75rem",
            },
        elements: {
          cardBox: {
            backgroundColor: isDark ? "#0B0C0F" : "#FFFFFF",
            borderColor: isDark ? "#1E2028" : "#DCD8CC",
          },
          card: {
            backgroundColor: isDark ? "#0B0C0F" : "#FFFFFF",
            color: isDark ? "#F5F5F7" : "#08090B",
          },
          footer: {
            backgroundColor: isDark ? "#0B0C0F" : "#FFFFFF",
            backgroundImage: "none",
            borderTopColor: isDark ? "#1E2028" : "#DCD8CC",
          },
          footerAction: {
            backgroundColor: isDark ? "#0B0C0F" : "#FFFFFF",
          },
          badge: {
            backgroundColor: isDark ? "#12141A" : "#F2EFE7",
            color: isDark ? "#8A8F98" : "#555760",
            borderColor: isDark ? "#1E2028" : "#DCD8CC",
          },
          formButtonPrimary: {
            backgroundColor: "#EF233C",
            color: "#FFFFFF",
          },
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}
