/**
 * Administrator-controlled provisioning script for Our Little World.
 * Creates the shared couple_spaces row and the two authorised partner accounts in Supabase Auth.
 *
 * Usage:
 *   node --env-file=.env.local scripts/provision-couple.mjs
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const PARTNER_A_EMAIL = process.env.PARTNER_A_EMAIL;
const PARTNER_A_PASSWORD = process.env.PARTNER_A_PASSWORD;
const PARTNER_A_NAME = process.env.PARTNER_A_NAME || "You";

const PARTNER_B_EMAIL = process.env.PARTNER_B_EMAIL;
const PARTNER_B_PASSWORD = process.env.PARTNER_B_PASSWORD;
const PARTNER_B_NAME = process.env.PARTNER_B_NAME || "My Love";

const DEFAULT_LETTER = `Hey, my love.

I know things haven't been perfect, and I know I haven't always got everything right.

I'm genuinely sorry for the moments when I hurt you. You deserve to feel loved, valued and understood.

I don't expect a website or a few words to fix everything. I just wanted to create something that reminds you how much you mean to me.

This little space is for us, for our memories, our recipes, our silly moments and all the beautiful things still waiting for us.

I love you.`;

const DEFAULT_CHRISTMAS_LETTER = `To my favourite person,

Merry Christmas, Pandaaaa.

If I could wrap up one thing for you this Christmas, it would be all the little moments that make you smile.

I know I am not perfect, and I know I have my moments, but I hope you never doubt how special you are to me.

Thank you for being part of my life, for all the memories we've made, and for all the little adventures still waiting for us.

I hope we get to make many more Christmas memories together.

With all my love.`;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

if (!PARTNER_A_EMAIL || !PARTNER_A_PASSWORD || !PARTNER_B_EMAIL || !PARTNER_B_PASSWORD) {
  console.error("Set PARTNER_A_EMAIL, PARTNER_A_PASSWORD, PARTNER_B_EMAIL, PARTNER_B_PASSWORD.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensurePartnerUser(email, password, displayName) {
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers();
  if (listErr) throw listErr;

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );
  if (existing) {
    console.log(`Partner account already exists: ${email} (${existing.id})`);
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: email.toLowerCase(),
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error) throw error;
  console.log(`Created partner account: ${email} (${data.user.id})`);
  return data.user.id;
}

async function run() {
  // 1. Ensure couple_spaces row exists first so trigger on auth.users matches emails
  const { data: existingSpaces, error: spaceErr } = await supabase
    .from("couple_spaces")
    .select("*")
    .limit(1);
  if (spaceErr) throw spaceErr;

  let space = existingSpaces?.[0];
  if (!space) {
    const { data: inserted, error: insErr } = await supabase
      .from("couple_spaces")
      .insert({
        title: "Our Little World",
        partner_a_email: PARTNER_A_EMAIL.toLowerCase(),
        partner_b_email: PARTNER_B_EMAIL.toLowerCase(),
        relationship_start_date: "2024-02-14",
        welcome_message:
          "All the quiet mornings, sunlit afternoons, shared plates, and unguarded laughs that belong only to us.",
        letter_title: "A Letter For You",
        letter_content: DEFAULT_LETTER,
        christmas_letter_content: DEFAULT_CHRISTMAS_LETTER,
      })
      .select()
      .single();
    if (insErr) throw insErr;
    space = inserted;
    console.log(`Created couple_spaces record: ${space.id}`);
  } else {
    console.log(`Using existing couple_spaces record: ${space.id}`);
  }

  // 2. Provision the two partner auth accounts
  const partnerAId = await ensurePartnerUser(
    PARTNER_A_EMAIL,
    PARTNER_A_PASSWORD,
    PARTNER_A_NAME
  );
  const partnerBId = await ensurePartnerUser(
    PARTNER_B_EMAIL,
    PARTNER_B_PASSWORD,
    PARTNER_B_NAME
  );

  // 3. Ensure partner IDs and profiles are linked
  await supabase.from("profiles").upsert([
    { id: partnerAId, email: PARTNER_A_EMAIL.toLowerCase(), display_name: PARTNER_A_NAME },
    { id: partnerBId, email: PARTNER_B_EMAIL.toLowerCase(), display_name: PARTNER_B_NAME },
  ]);

  await supabase
    .from("couple_spaces")
    .update({ partner_a_id: partnerAId, partner_b_id: partnerBId })
    .eq("id", space.id);

  console.log("Provisioning complete! Couple Space ID:", space.id);
}

run().catch((err) => {
  console.error("Provisioning failed:", err);
  process.exit(1);
});
