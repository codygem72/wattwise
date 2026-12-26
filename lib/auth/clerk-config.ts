import { getPublicEnv, getServerEnv } from "@/lib/env";

export function isClerkPublicConfigured(): boolean {
  const pub = getPublicEnv();
  return Boolean(pub.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

/**
 * Extracts the Clerk Frontend API HTTPS origin (e.g. https://...clerk.accounts.dev)
 * from the public publishable key for DNS/TLS preconnect hints.
 */
export function getClerkFrontendApiOrigin(): string | null {
  const key = getPublicEnv().NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!key) return null;
  const parts = key.split("_");
  if (parts.length < 3 || !parts[2]) return null;
  try {
    const raw =
      typeof Buffer !== "undefined"
        ? Buffer.from(parts[2], "base64").toString("utf8")
        : atob(parts[2]);
    const host = raw.replace(/\$$/, "").trim();
    if (!host || !host.includes(".")) return null;
    return `https://${host}`;
  } catch {
    return null;
  }
}

export function isClerkConfigured(): boolean {
  if (typeof window !== "undefined") {
    return isClerkPublicConfigured();
  }
  const env = getServerEnv();
  return Boolean(
    env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY,
  );
}
