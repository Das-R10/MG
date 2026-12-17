import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  isSupabaseConfigured,
  signSessionToken,
} from "@/lib/auth";
import { authenticateLocalUser } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const email = body.email?.trim() || "";
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter both email and password." },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const cookieStore = await cookies();
      const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
      const supabase = createSupabaseServerClient(cookieStore);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || "Invalid email or password." },
          { status: 401 }
        );
      }

      const { data: space } = await supabase
        .from("couple_spaces")
        .select("id, partner_a_email, partner_b_email")
        .limit(1)
        .maybeSingle();

      const emailLower = (data.user.email || "").toLowerCase();
      if (
        !space ||
        (space.partner_a_email?.toLowerCase() !== emailLower &&
          space.partner_b_email?.toLowerCase() !== emailLower)
      ) {
        await supabase.auth.signOut();
        return NextResponse.json(
          { error: "This account is not authorized for Our Little World." },
          { status: 403 }
        );
      }

      return NextResponse.json({ ok: true });
    }

    const user = authenticateLocalUser(email, password);
    if (!user) {
      return NextResponse.json(
        { error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    const token = signSessionToken(user);
    const response = NextResponse.json({ user });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign-in failed." },
      { status: 500 }
    );
  }
}
