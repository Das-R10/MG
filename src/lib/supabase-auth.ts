import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";
import type { AuthUser, PartnerRole } from "@/types/journal";

export function createSupabaseServerClient(cookieStore: ReadonlyRequestCookies) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Components cannot mutate cookies directly
        }
      },
    },
  });
}

export async function getSupabaseSessionUser(
  cookieStore: ReadonlyRequestCookies
): Promise<AuthUser | null> {
  try {
    const supabase = createSupabaseServerClient(cookieStore);
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user || !user.email) return null;

    const { data: space } = await supabase
      .from("couple_spaces")
      .select("id, partner_a_id, partner_b_id, partner_a_email, partner_b_email")
      .limit(1)
      .maybeSingle();

    if (!space) return null;

    const emailLower = user.email.toLowerCase();
    let role: PartnerRole | null = null;
    if (
      space.partner_a_id === user.id ||
      space.partner_a_email?.toLowerCase() === emailLower
    ) {
      role = "partner_a";
    } else if (
      space.partner_b_id === user.id ||
      space.partner_b_email?.toLowerCase() === emailLower
    ) {
      role = "partner_b";
    }

    if (!role) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle();

    return {
      id: user.id,
      email: user.email,
      displayName:
        profile?.display_name ||
        (user.user_metadata?.display_name as string) ||
        user.email.split("@")[0],
      role,
      coupleId: space.id,
    };
  } catch {
    return null;
  }
}
