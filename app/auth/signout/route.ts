import { NextResponse, type NextRequest } from "next/server";
import { invalidateCachedUserSessions } from "@/lib/supabase/auth-cache";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.id) {
        invalidateCachedUserSessions(user.id);
      }
      await supabase.auth.signOut();
    } catch {
      // Proceed to redirect to login cleanly even if cookie cleanup failed
    }
  }

  return NextResponse.redirect(`${origin}/login`, { status: 303 });
}
