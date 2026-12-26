import type { Metadata } from "next";
import { Caveat, Inter, JetBrains_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { ClerkThemedProvider } from "@/components/theme/clerk-themed-provider";
import {
  ThemeProvider,
  type WattWiseTheme,
} from "@/components/theme/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { isClerkPublicConfigured } from "@/lib/auth/clerk-config";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-script",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "WattWise — Electricity Bill Analysis & Anomaly Detection",
    template: "%s | WattWise",
  },
  description:
    "Analyze electricity bills, track daily kWh consumption, detect explainable usage anomalies, forecast future demand, and estimate tariff costs.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkPublicConfigured();
  const cookieStore = await cookies();
  const cookieTheme = cookieStore.get("wattwise-theme")?.value;
  const initialTheme: WattWiseTheme =
    cookieTheme === "light" ? "light" : "dark";

  return (
    <html
      lang="en"
      data-theme={initialTheme}
      className={`${inter.variable} ${jetbrainsMono.variable} ${caveat.variable} ${initialTheme}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-[var(--background)] font-sans text-[var(--foreground)] antialiased">
        <ThemeProvider initialTheme={initialTheme}>
          <ClerkThemedProvider enabled={clerkEnabled}>
            <ToastProvider>{children}</ToastProvider>
          </ClerkThemedProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
