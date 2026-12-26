import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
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
  return (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="min-h-screen bg-[var(--background)] font-sans text-[var(--foreground)] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
