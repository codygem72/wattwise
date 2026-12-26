import { getPublicEnv, getServerEnv } from "@/lib/env";

export function isClerkPublicConfigured(): boolean {
  const pub = getPublicEnv();
  return Boolean(pub.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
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
