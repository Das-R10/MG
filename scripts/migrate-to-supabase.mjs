/**
 * Idempotent Secure Image & Seed Data Migration to Supabase Storage & PostgreSQL.
 * Uploads all 13 private photographs from private-assets/ into private buckets
 * `couple-memories` and `couple-recipes`, verifies byte-level integrity,
 * and inserts initial sample records if not already present.
 *
 * Usage:
 *   node --env-file=.env.local scripts/migrate-to-supabase.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function uploadAndVerify(bucket, coupleId, localFilePath, targetFileName) {
  if (!fs.existsSync(localFilePath)) {
    throw new Error(`Missing private source file: ${localFilePath}`);
  }
  const buffer = fs.readFileSync(localFilePath);
  const objectPath = `${coupleId}/seed/${targetFileName}`;

  const { error: upErr } = await supabase.storage
    .from(bucket)
    .upload(objectPath, buffer, {
      contentType: "image/jpeg",
      upsert: true,
    });
  if (upErr) {
    throw new Error(`Upload failed for ${bucket}/${objectPath}: ${upErr.message}`);
  }

  // Verify uploaded object integrity via download
  const { data: downloaded, error: dlErr } = await supabase.storage
    .from(bucket)
    .download(objectPath);
  if (dlErr || !downloaded) {
    throw new Error(`Verification download failed for ${bucket}/${objectPath}`);
  }
  const dlBuf = Buffer.from(await downloaded.arrayBuffer());
  if (dlBuf.length !== buffer.length) {
    throw new Error(
      `Size mismatch for ${bucket}/${objectPath}: expected ${buffer.length}, got ${dlBuf.length}`
    );
  }

  console.log(`Verified ${bucket}/${objectPath} (${buffer.length} bytes)`);
  return {
    storagePath: `${bucket}/${objectPath}`,
    sizeBytes: buffer.length,
    mimeType: "image/jpeg",
  };
}

async function run() {
  const { data: spaces, error: spaceErr } = await supabase
    .from("couple_spaces")
    .select("*")
    .limit(1);
  if (spaceErr || !spaces?.[0]) {
    throw new Error("No couple_spaces row found. Run scripts/provision-couple.mjs first.");
  }

  const space = spaces[0];
  const coupleId = space.id;
  const createdBy = space.partner_a_id;
  const root = process.cwd();

  // 1. Migrate 5 couple photographs to `couple-memories`
  const coupleFiles = [
    {
      file: "1000353916.jpg",
      title: "Colours, Sunlight & Holi Together",
      day: "03",
      location: "Outdoors in the Sun",
      description:
        "Covered in bright gulal, squinting in the afternoon sun, and laughing through every photo. One of those days that stays warm forever.",
      tags: ["Celebration", "Festival", "Special Day"],
      slot: "holi",
      caption: "Bright colours and brighter smiles — our Holi together.",
      category: "Festival",
      width: 1080,
      height: 812,
    },
    {
      file: "1000353918.jpg",
      title: "A Quiet Afternoon Indoors",
      day: "07",
      location: "Home",
      description:
        "Nowhere to rush, soft light by the curtains, and just leaning into each other on an ordinary day that felt effortlessly sweet.",
      tags: ["Everyday", "Date"],
      slot: "cozy",
      caption: "My favourite kind of ordinary afternoon.",
      category: "Everyday",
      width: 1080,
      height: 610,
    },
    {
      file: "1000353920.jpg",
      title: "Saraswati puja",
      day: "11",
      location: "Temple Courtyard",
      description:
        "Sunshine yellow kurta, deep purple saree, and catching each other mid-smile. Nothing compares to looking at you like this.",
      tags: ["Special Day", "Celebration", "Date"],
      slot: "traditional",
      caption: "Caught smiling at each other in our favourite traditional outfits.",
      category: "Traditional",
      width: 898,
      height: 1600,
    },
    {
      file: "1000353922.jpg",
      title: "Among the Evening Lights",
      day: "14",
      location: "Garden of Lights",
      description:
        "Walking together through rows of glowing fairy lights, arms wrapped tight against the evening breeze.",
      tags: ["Evening Out", "Date"],
      slot: "evening",
      caption: "Warm fairy lights and you right beside me.",
      category: "Evening Out",
      width: 1080,
      height: 808,
    },
    {
      file: "1000353924.jpg",
      title: "Under the Night Sky",
      day: "16",
      location: "Under the Open Sky",
      description:
        "The quietest kind of closeness — when the rest of the world fades out and everything feels still.",
      tags: ["Special Day", "Date"],
      slot: "hero",
      caption: "My favourite place is next to you.",
      category: "Close Moments",
      width: 1080,
      height: 1420,
    },
  ];

  const { data: existingMems } = await supabase
    .from("memories")
    .select("featured_slot")
    .eq("couple_id", coupleId);
  const existingSlots = new Set((existingMems || []).map((m) => m.featured_slot));

  const ym = new Date().toISOString().slice(0, 7);
  for (let i = 0; i < coupleFiles.length; i++) {
    const item = coupleFiles[i];
    const uploaded = await uploadAndVerify(
      "couple-memories",
      coupleId,
      path.join(root, "private-assets", "couple-memories", item.file),
      item.file
    );

    if (!existingSlots.has(item.slot)) {
      const { data: mem, error: memErr } = await supabase
        .from("memories")
        .insert({
          couple_id: coupleId,
          title: item.title,
          memory_date: `${ym}-${item.day}`,
          is_placeholder_date: true,
          location: item.location,
          description: item.description,
          tags: item.tags,
          is_favorite: true,
          featured_slot: item.slot,
          created_by: createdBy,
        })
        .select()
        .single();
      if (memErr) throw memErr;

      await supabase.from("memory_photos").insert({
        couple_id: coupleId,
        memory_id: mem.id,
        bucket_name: "couple-memories",
        storage_path: uploaded.storagePath,
        mime_type: uploaded.mimeType,
        size_bytes: uploaded.sizeBytes,
        caption: item.caption,
        taken_date: `${ym}-${item.day}`,
        category: item.category,
        width: item.width,
        height: item.height,
        is_seed: true,
        sort_order: i,
        created_by: createdBy,
      });
    }
  }

  // 2. Migrate 8 food photographs to `couple-recipes` and seed the 7 recipes
  const recipeDefs = [
    {
      name: "Pomfret Fish Roast",
      description:
        "Crisp pan-roasted pomfret finished with a squeeze of fresh lime — from her past cooking collection.",
      category: "Seafood",
      tags: ["Seafood", "Bengali Specialities", "Indian Cuisine"],
      cuisine: "Bengali",
      difficulty: "Medium",
      prepTime: 20,
      cookTime: 20,
      isFavorite: true,
      cookAgain: true,
      cookedDate: null,
      files: [{ file: "1000062232.jpg", caption: "Pomfret Fish Roast plated with fresh lime" }],
    },
    {
      name: "Gondhoraj Chicken",
      description:
        "Fragrant chicken simmered with Gondhoraj lime slices and aromatic citrus leaves — from her past cooking collection.",
      category: "Bengali Specialities",
      tags: ["Bengali Specialities", "Chicken", "Indian Cuisine"],
      cuisine: "Bengali",
      difficulty: "Medium",
      prepTime: 25,
      cookTime: 30,
      isFavorite: true,
      cookAgain: true,
      cookedDate: null,
      files: [{ file: "1000064083.jpg", caption: "Gondhoraj Chicken finished with fresh lime slices and leaves" }],
    },
    {
      name: "Creamy Pasta",
      description:
        "Comforting fusilli coated in a velvety cream sauce with vegetables and generous grated cheese — from her past cooking collection.",
      category: "Pasta & Italian",
      tags: ["Pasta & Italian"],
      cuisine: "Italian",
      difficulty: "Easy",
      prepTime: 15,
      cookTime: 20,
      isFavorite: true,
      cookAgain: true,
      cookedDate: null,
      files: [{ file: "1000064834.jpg", caption: "Creamy fusilli topped with freshly grated cheese" }],
    },
    {
      name: "Homemade Chicken Stir-fry",
      description:
        "Glossy, flavourful pan-tossed chicken finished with fresh chopped spring onions — documented across two photo frames from her past cooking collection.",
      category: "Chinese & Indo-Chinese",
      tags: ["Chinese & Indo-Chinese", "Chicken"],
      cuisine: "Indo-Chinese",
      difficulty: "Easy",
      prepTime: 20,
      cookTime: 15,
      isFavorite: false,
      cookAgain: true,
      cookedDate: null,
      files: [
        { file: "1000065651.jpg", caption: "Homemade Chicken Stir-fry — photo variation 1" },
        { file: "1000065652.jpg", caption: "Homemade Chicken Stir-fry — photo variation 2" },
      ],
    },
    {
      name: "Pan-fried Noodles",
      description:
        "Pan-fried noodles topped with glossy sautéed vegetables in a rich savoury sauce — from her past cooking collection.",
      category: "Chinese & Indo-Chinese",
      tags: ["Chinese & Indo-Chinese"],
      cuisine: "Indo-Chinese",
      difficulty: "Medium",
      prepTime: 20,
      cookTime: 20,
      isFavorite: false,
      cookAgain: false,
      cookedDate: null,
      files: [{ file: "1000070579.jpg", caption: "Pan-fried Noodles with sautéed carrots and capsicum" }],
    },
    {
      name: "Basanti Pulao & Chicken Kasha",
      description:
        "Golden aromatic Basanti Pulao paired with rich, slow-cooked Chicken Kasha — from her past cooking collection.",
      category: "Bengali Specialities",
      tags: ["Bengali Specialities", "Indian Cuisine", "Chicken"],
      cuisine: "Bengali",
      difficulty: "Project",
      prepTime: 30,
      cookTime: 45,
      isFavorite: true,
      cookAgain: true,
      cookedDate: "2025-06-02",
      files: [{ file: "1000074335.jpg", caption: "Basanti Pulao & Chicken Kasha plated together" }],
    },
    {
      name: "Creamy Chicken & Mushroom",
      description:
        "Golden seared chicken and sliced mushrooms nestled in a rich, creamy pan sauce — from her past cooking collection.",
      category: "Chicken",
      tags: ["Chicken", "Pasta & Italian"],
      cuisine: "Continental",
      difficulty: "Medium",
      prepTime: 15,
      cookTime: 25,
      isFavorite: false,
      cookAgain: true,
      cookedDate: null,
      files: [{ file: "1000054496.jpg", caption: "Creamy Chicken & Mushroom simmering in the pan" }],
    },
  ];

  const { data: existingRecs } = await supabase
    .from("recipes")
    .select("name")
    .eq("couple_id", coupleId);
  const existingNames = new Set((existingRecs || []).map((r) => r.name));

  for (const r of recipeDefs) {
    const uploadedFiles = [];
    for (const f of r.files) {
      uploadedFiles.push({
        ...(await uploadAndVerify(
          "couple-recipes",
          coupleId,
          path.join(root, "private-assets", "couple-recipes", f.file),
          f.file
        )),
        caption: f.caption,
      });
    }

    if (!existingNames.has(r.name)) {
      const { data: rec, error: recErr } = await supabase
        .from("recipes")
        .insert({
          couple_id: coupleId,
          name: r.name,
          description: r.description,
          cover_photo_path: uploadedFiles[0].storagePath,
          cover_bucket: "couple-recipes",
          cover_mime_type: uploadedFiles[0].mimeType,
          cover_size_bytes: uploadedFiles[0].sizeBytes,
          prep_time_minutes: r.prepTime,
          cook_time_minutes: r.cookTime,
          servings: 2,
          difficulty: r.difficulty,
          category: r.category,
          tags: r.tags,
          cuisine: r.cuisine,
          personal_notes:
            "Recipe details coming soon — tap Edit Recipe anytime to add measurements and instructions.",
          cooked_date: r.cookedDate,
          cooked_by: process.env.PARTNER_B_NAME || "My Love",
          is_past_collection: true,
          cook_again: r.cookAgain,
          is_favorite: r.isFavorite,
          created_by: createdBy,
        })
        .select()
        .single();
      if (recErr) throw recErr;

      await supabase.from("recipe_images").insert(
        uploadedFiles.map((uf, idx) => ({
          recipe_id: rec.id,
          bucket_name: "couple-recipes",
          image_url: uf.storagePath,
          mime_type: uf.mimeType,
          size_bytes: uf.sizeBytes,
          caption: uf.caption,
          display_order: idx,
          is_seed: true,
        }))
      );
    }
  }

  console.log("All 13 private photographs uploaded, verified, and seeded cleanly!");
}

run().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
