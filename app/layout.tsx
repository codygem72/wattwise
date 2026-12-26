import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { isClerkPublicConfigured } from "@/lib/auth/clerk-config";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkPublicConfigured();
  const content = (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="min-h-screen bg-[var(--background)] font-sans text-[var(--foreground)] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );

  if (!clerkEnabled) {
    return content;
  }

  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/signup"
      afterSignOutUrl="/login"
      appearance={{
        variables: {
          colorPrimary: "#38bdf8",
          colorBackground: "#111c2e",
          colorForeground: "#f1f5f9",
          colorMutedForeground: "#94a3b8",
          colorInput: "#0b1220",
          colorInputForeground: "#f1f5f9",
          borderRadius: "0.75rem",
        },
      }}
    >
      {content}
    </ClerkProvider>
  );
}
