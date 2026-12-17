import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, isSupabaseConfigured } from "@/lib/auth";

export async function POST() {
  if (isSupabaseConfigured()) {
    const cookieStore = await cookies();
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(cookieStore);
    await supabase.auth.signOut();
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
