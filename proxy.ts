import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { isClerkConfigured } from "@/lib/auth/clerk-config";
import { isAuthRoute, isProtectedRoute } from "@/lib/supabase/proxy";

const clerkHandler = clerkMiddleware(async (auth, request) => {
  const { pathname, search } = request.nextUrl;
  const { userId } = await auth();

  if (isProtectedRoute(pathname) && !userId) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute(pathname) && userId) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
});

export async function proxy(request: NextRequest, event: unknown) {
  if (!isClerkConfigured()) {
    const { pathname, search } = request.nextUrl;
    if (isProtectedRoute(pathname)) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirectTo", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return (clerkHandler as (req: NextRequest, evt: unknown) => Promise<Response>)(
    request,
    event,
  );
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|js|css)$).*)",
  ],
};
