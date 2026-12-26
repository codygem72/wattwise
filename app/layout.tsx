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
          colorPrimary: "#ffc900",
          colorBackground: "#101216",
          colorForeground: "#f5f3ef",
          colorMutedForeground: "#a8a59e",
          colorInput: "#08090B",
          colorInputForeground: "#f5f3ef",
          borderRadius: "0.75rem",
        },
        elements: {
          card: "bg-[#101216] border border-[#262932] shadow-2xl",
          headerTitle: "text-[#f5f3ef]",
          headerSubtitle: "text-[#a8a59e]",
          socialButtonsBlockButton:
            "bg-[#181B22] border border-[#262932] text-[#f5f3ef] hover:bg-[#222630] hover:border-[#ffc900]/50",
          socialButtonsBlockButtonText: "text-[#f5f3ef] font-medium",
          socialButtonsProviderIcon__google: "brightness-110",
          dividerLine: "bg-[#262932]",
          dividerText: "text-[#a8a59e]",
          formFieldLabel: "text-[#f5f3ef]",
          formFieldInput:
            "bg-[#08090B] border-[#262932] text-[#f5f3ef] placeholder:text-[#78756e]",
          formButtonPrimary:
            "bg-[#ffc900] text-[#08090B] hover:bg-[#ffd84d] font-semibold",
          footerActionText: "text-[#a8a59e]",
          footerActionLink: "text-[#ffc900] hover:text-[#ffd84d]",
          identityPreviewText: "text-[#f5f3ef]",
          identityPreviewEditButton: "text-[#ffc900]",
        },
      }}
    >
      {content}
    </ClerkProvider>
  );
}
