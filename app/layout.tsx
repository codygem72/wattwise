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
        elements: {
          card: "bg-[#111c2e] border border-[#263449] shadow-2xl",
          headerTitle: "text-[#f1f5f9]",
          headerSubtitle: "text-[#94a3b8]",
          socialButtonsBlockButton:
            "bg-[#17243a] border border-[#263449] text-[#f1f5f9] hover:bg-[#1e2f4a] hover:border-[#38bdf8]/40",
          socialButtonsBlockButtonText: "text-[#f1f5f9] font-medium",
          socialButtonsProviderIcon__google: "brightness-110",
          dividerLine: "bg-[#263449]",
          dividerText: "text-[#94a3b8]",
          formFieldLabel: "text-[#e2e8f0]",
          formFieldInput:
            "bg-[#0b1220] border-[#263449] text-[#f1f5f9] placeholder:text-[#64748b]",
          formButtonPrimary:
            "bg-[#38bdf8] text-[#0b1220] hover:bg-[#7dd3fc] font-semibold",
          footerActionText: "text-[#94a3b8]",
          footerActionLink: "text-[#38bdf8] hover:text-[#7dd3fc]",
          identityPreviewText: "text-[#f1f5f9]",
          identityPreviewEditButton: "text-[#38bdf8]",
        },
      }}
    >
      {content}
    </ClerkProvider>
  );
}
