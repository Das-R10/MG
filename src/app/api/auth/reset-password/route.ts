import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  hashPassword,
  isSupabaseConfigured,
  requireApiUser,
} from "@/lib/auth";
import { getLocalDb } from "@/lib/local-db";

// Request password reset email (Supabase)
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string };
    const email = body.email?.trim() || "";
    if (!email) {
      return NextResponse.json(
        { error: "Please enter your email address." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Password reset emails require Supabase Auth configuration. In local SQLite mode, update PARTNER_A_PASSWORD / PARTNER_B_PASSWORD in .env.local or sign in to change your passkey.",
        },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(cookieStore);
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      request.headers.get("origin") ||
      "http://localhost:3000";

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      message:
        "If that email belongs to an authorised partner account, a reset link has been sent.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reset request failed" },
      { status: 500 }
    );
  }
}

// Update password for currently authenticated session
export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { password?: string };
    const password = body.password || "";
    if (password.length < 8) {
      return NextResponse.json(
        { error: "New passkey must be at least 8 characters." },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const cookieStore = await cookies();
      const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
      const supabase = createSupabaseServerClient(cookieStore);
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    const db = getLocalDb();
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hashPassword(password),
      user.id
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
