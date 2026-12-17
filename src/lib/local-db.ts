import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { hashPassword } from "@/lib/auth";
import {
  DEFAULT_CHRISTMAS_LETTER_CONTENT,
  DEFAULT_LETTER_CONTENT,
} from "@/lib/constants";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as {
  DatabaseSync: new (path: string) => DatabaseSyncType;
};

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "our-little-world.sqlite");

let cachedDb: DatabaseSyncType | null = null;

function ensureColumn(
  db: DatabaseSyncType,
  table: string,
  column: string,
  definition: string
) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as {
    name: string;
  }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

export function getLocalDb(): DatabaseSyncType {
  if (cachedDb) return cachedDb;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('partner_a', 'partner_b')),
      couple_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS couple_spaces (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      partner_a_id TEXT NOT NULL,
      partner_b_id TEXT NOT NULL,
      partner_a_email TEXT NOT NULL,
      partner_b_email TEXT NOT NULL,
      partner_a_name TEXT NOT NULL,
      partner_b_name TEXT NOT NULL,
      relationship_start_date TEXT NOT NULL,
      welcome_message TEXT NOT NULL,
      letter_title TEXT NOT NULL,
      letter_content TEXT NOT NULL,
      christmas_letter_content TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memories (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      memory_date TEXT NOT NULL,
      is_placeholder_date INTEGER NOT NULL DEFAULT 0,
      location TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      featured_slot TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memory_photos (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      memory_id TEXT REFERENCES memories(id) ON DELETE SET NULL,
      bucket_name TEXT NOT NULL DEFAULT 'couple-memories',
      storage_path TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      caption TEXT NOT NULL DEFAULT '',
      taken_date TEXT,
      category TEXT NOT NULL DEFAULT 'Everyday',
      width INTEGER,
      height INTEGER,
      is_seed INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      cover_photo_path TEXT,
      prep_time_minutes INTEGER NOT NULL DEFAULT 15,
      cook_time_minutes INTEGER NOT NULL DEFAULT 20,
      servings INTEGER NOT NULL DEFAULT 2,
      difficulty TEXT NOT NULL DEFAULT 'Easy',
      category TEXT NOT NULL DEFAULT 'Bengali Specialities',
      tags_json TEXT NOT NULL DEFAULT '[]',
      cuisine TEXT NOT NULL DEFAULT 'Home-cooked',
      personal_notes TEXT NOT NULL DEFAULT '',
      cooked_date TEXT,
      cooked_by TEXT NOT NULL DEFAULT '',
      is_past_collection INTEGER NOT NULL DEFAULT 0,
      cook_again INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipe_images (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_seed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      quantity TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS recipe_steps (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      instruction TEXT NOT NULL,
      step_number INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipe_ratings (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      review TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE (recipe_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS cooking_journal (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      recipe_id TEXT REFERENCES recipes(id) ON DELETE SET NULL,
      recipe_title TEXT NOT NULL DEFAULT '',
      cooked_date TEXT NOT NULL,
      cooked_by TEXT NOT NULL DEFAULT '',
      photo_path TEXT,
      rating INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipe_bucket_list (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      completed INTEGER NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS personal_notes (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0,
      author_name TEXT NOT NULL DEFAULT '',
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS heartbreak_notebook_entries (
      id TEXT PRIMARY KEY,
      couple_id TEXT NOT NULL REFERENCES couple_spaces(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      what_happened TEXT NOT NULL,
      how_it_felt TEXT NOT NULL DEFAULT '',
      wish_differently TEXT NOT NULL DEFAULT '',
      entry_date TEXT,
      status TEXT NOT NULL DEFAULT 'unresolved' CHECK (status IN ('unresolved', 'addressed')),
      is_acknowledged INTEGER NOT NULL DEFAULT 0,
      acknowledged_at TEXT,
      partner_response TEXT NOT NULL DEFAULT '',
      responded_by TEXT NOT NULL DEFAULT '',
      responded_at TEXT,
      author_name TEXT NOT NULL DEFAULT '',
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing local SQLite databases
  ensureColumn(db, "couple_spaces", "christmas_letter_content", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "memory_photos", "bucket_name", "TEXT NOT NULL DEFAULT 'couple-memories'");
  ensureColumn(db, "memory_photos", "mime_type", "TEXT NOT NULL DEFAULT 'image/jpeg'");
  ensureColumn(db, "memory_photos", "size_bytes", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "recipes", "description", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "recipes", "tags_json", "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, "recipes", "cooked_date", "TEXT");
  ensureColumn(db, "recipes", "cooked_by", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(
    db,
    "recipes",
    "is_past_collection",
    "INTEGER NOT NULL DEFAULT 0"
  );
  ensureColumn(db, "recipes", "cook_again", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "recipes", "cover_size_bytes", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "recipe_images", "bucket_name", "TEXT NOT NULL DEFAULT 'couple-recipes'");
  ensureColumn(db, "recipe_images", "mime_type", "TEXT NOT NULL DEFAULT 'image/jpeg'");
  ensureColumn(db, "recipe_images", "size_bytes", "INTEGER NOT NULL DEFAULT 0");

  seedInitialData(db);
  syncPartnerAccountsFromEnv(db);
  ensureChristmasLetterSeed(db);
  seedRealRecipeCollection(db);
  migrateLegacyPublicPaths(db);
  cachedDb = db;
  return db;
}

function seedInitialData(db: DatabaseSyncType) {
  const existingSpace = db
    .prepare("SELECT id FROM couple_spaces LIMIT 1")
    .get() as { id: string } | undefined;

  if (existingSpace) return;

  const now = new Date().toISOString();
  const coupleId = "couple-space-001";
  const partnerAId = "partner-a-001";
  const partnerBId = "partner-b-002";

  const partnerAEmail =
    process.env.PARTNER_A_EMAIL || "partner1@ourlittleworld.local";
  const partnerAPass = process.env.PARTNER_A_PASSWORD || "";
  const partnerAName = process.env.PARTNER_A_NAME || "Partner One";

  const partnerBEmail =
    process.env.PARTNER_B_EMAIL || "partner2@ourlittleworld.local";
  const partnerBPass = process.env.PARTNER_B_PASSWORD || "";
  const partnerBName = process.env.PARTNER_B_NAME || "Partner Two";

  db.prepare(
    `INSERT INTO couple_spaces (
      id, title, partner_a_id, partner_b_id,
      partner_a_email, partner_b_email, partner_a_name, partner_b_name,
      relationship_start_date, welcome_message, letter_title, letter_content, christmas_letter_content, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    coupleId,
    "Our Little World",
    partnerAId,
    partnerBId,
    partnerAEmail.toLowerCase(),
    partnerBEmail.toLowerCase(),
    partnerAName,
    partnerBName,
    "2024-02-14",
    "All the quiet mornings, sunlit afternoons, shared plates, and unguarded laughs that belong only to us.",
    "A Letter For You",
    DEFAULT_LETTER_CONTENT,
    DEFAULT_CHRISTMAS_LETTER_CONTENT,
    now
  );

  const insertUser = db.prepare(
    `INSERT INTO users (id, email, display_name, password_hash, role, couple_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertUser.run(
    partnerAId,
    partnerAEmail.toLowerCase(),
    partnerAName,
    hashPassword(partnerAPass),
    "partner_a",
    coupleId,
    now
  );
  insertUser.run(
    partnerBId,
    partnerBEmail.toLowerCase(),
    partnerBName,
    hashPassword(partnerBPass),
    "partner_b",
    coupleId,
    now
  );

  const currentMonth = new Date().toISOString().slice(0, 7);
  const seedMemories = [
    {
      id: "mem-seed-holi",
      title: "Colours, Sunlight & Holi Together",
      memoryDate: `${currentMonth}-03`,
      location: "Outdoors in the Sun",
      description:
        "Covered in bright gulal, squinting in the afternoon sun, and laughing through every photo. One of those days that stays warm forever.",
      tags: ["Celebration", "Festival", "Special Day"],
      isFavorite: 1,
      featuredSlot: "holi",
      photoId: "photo-seed-1",
      storagePath: "couple-memories/seed/1000353916.jpg",
      caption: "Bright colours and brighter smiles — our Holi together.",
      category: "Festival",
      width: 1080,
      height: 812,
    },
    {
      id: "mem-seed-cozy",
      title: "A Quiet Afternoon Indoors",
      memoryDate: `${currentMonth}-07`,
      location: "Home",
      description:
        "Nowhere to rush, soft light by the curtains, and just leaning into each other on an ordinary day that felt effortlessly sweet.",
      tags: ["Everyday", "Date"],
      isFavorite: 1,
      featuredSlot: "cozy",
      photoId: "photo-seed-2",
      storagePath: "couple-memories/seed/1000353918.jpg",
      caption: "My favourite kind of ordinary afternoon.",
      category: "Everyday",
      width: 1080,
      height: 610,
    },
    {
      id: "mem-seed-traditional",
      title: "Saraswati puja",
      memoryDate: `${currentMonth}-11`,
      location: "Temple Courtyard",
      description:
        "Sunshine yellow kurta, deep purple saree, and catching each other mid-smile. Nothing compares to looking at you like this.",
      tags: ["Special Day", "Celebration", "Date"],
      isFavorite: 1,
      featuredSlot: "traditional",
      photoId: "photo-seed-3",
      storagePath: "couple-memories/seed/1000353920.jpg",
      caption: "Caught smiling at each other in our favourite traditional outfits.",
      category: "Traditional",
      width: 898,
      height: 1600,
    },
    {
      id: "mem-seed-evening",
      title: "Among the Evening Lights",
      memoryDate: `${currentMonth}-14`,
      location: "Garden of Lights",
      description:
        "Walking together through rows of glowing fairy lights, arms wrapped tight against the evening breeze.",
      tags: ["Evening Out", "Date"],
      isFavorite: 1,
      featuredSlot: "evening",
      photoId: "photo-seed-4",
      storagePath: "couple-memories/seed/1000353922.jpg",
      caption: "Warm fairy lights and you right beside me.",
      category: "Evening Out",
      width: 1080,
      height: 808,
    },
    {
      id: "mem-seed-embrace",
      title: "Under the Night Sky",
      memoryDate: `${currentMonth}-16`,
      location: "Under the Open Sky",
      description:
        "The quietest kind of closeness — when the rest of the world fades out and everything feels still.",
      tags: ["Special Day", "Date"],
      isFavorite: 1,
      featuredSlot: "hero",
      photoId: "photo-seed-5",
      storagePath: "couple-memories/seed/1000353924.jpg",
      caption: "My favourite place is next to you.",
      category: "Close Moments",
      width: 1080,
      height: 1420,
    },
  ];

  const insertMemory = db.prepare(
    `INSERT INTO memories (
      id, couple_id, title, memory_date, is_placeholder_date, location,
      description, tags_json, is_favorite, featured_slot, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertPhoto = db.prepare(
    `INSERT INTO memory_photos (
      id, couple_id, memory_id, storage_path, caption, taken_date,
      category, width, height, is_seed, sort_order, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
  );

  seedMemories.forEach((m, index) => {
    insertMemory.run(
      m.id,
      coupleId,
      m.title,
      m.memoryDate,
      m.location,
      m.description,
      JSON.stringify(m.tags),
      m.isFavorite,
      m.featuredSlot,
      partnerAId,
      now,
      now
    );
    insertPhoto.run(
      m.photoId,
      coupleId,
      m.id,
      m.storagePath,
      m.caption,
      m.memoryDate,
      m.category,
      m.width,
      m.height,
      index,
      partnerAId,
      now
    );
  });

  const seedNotes = [
    {
      id: "note-seed-1",
      category: "reasons_love",
      title: "The way your eyes light up",
      content:
        "Even on the most ordinary days, the moment you smile at me, everything in the room feels calmer and warmer.",
      isCompleted: 0,
      authorName: partnerAName,
    },
    {
      id: "note-seed-2",
      category: "reasons_love",
      title: "How safe you make quiet moments feel",
      content:
        "We never have to fill every second with noise. Sitting next to you is enough.",
      isCompleted: 0,
      authorName: partnerAName,
    },
    {
      id: "note-seed-3",
      category: "love_note",
      title: "For a heavy afternoon",
      content:
        "Whenever the day feels too loud or too fast, remember you don't have to carry any of it alone. I'm always on your team.",
      isCompleted: 0,
      authorName: partnerAName,
    },
    {
      id: "note-seed-4",
      category: "reminder",
      title: "Always remember",
      content:
        "Drink water, breathe slowly, and text me when you reach home — even if it's late.",
      isCompleted: 0,
      authorName: partnerBName,
    },
    {
      id: "note-seed-5",
      category: "date_idea",
      title: "Late-night chai & long drive",
      content:
        "No destination, just good music, warm cups, and catching up on everything.",
      isCompleted: 0,
      authorName: partnerAName,
    },
    {
      id: "note-seed-6",
      category: "places",
      title: "A quiet hill town in winter",
      content:
        "Misty mornings, warm sweaters, and walking around with nowhere to be.",
      isCompleted: 0,
      authorName: partnerAName,
    },
    {
      id: "note-seed-7",
      category: "together",
      title: "Cook a full three-course dinner together",
      content:
        "Put on our favourite playlist, open every window, and make everything from scratch.",
      isCompleted: 0,
      authorName: partnerBName,
    },
    {
      id: "note-seed-8",
      category: "bucket_list",
      title: "Print a physical photo album every year",
      content:
        "Keep adding to Our Little World online, and print our favourite frames onto real paper each anniversary.",
      isCompleted: 0,
      authorName: partnerAName,
    },
  ];

  const insertNote = db.prepare(
    `INSERT INTO personal_notes (
      id, couple_id, category, title, content, is_completed, author_name, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const n of seedNotes) {
    insertNote.run(
      n.id,
      coupleId,
      n.category,
      n.title,
      n.content,
      n.isCompleted,
      n.authorName,
      partnerAId,
      now,
      now
    );
  }
}

function seedRealRecipeCollection(db: DatabaseSyncType) {
  const existingReal = db
    .prepare("SELECT id FROM recipes WHERE id = 'recipe-pomfret-roast'")
    .get() as { id: string } | undefined;

  if (existingReal) return;

  // Clean out old generic starter recipes if upgrading an existing local DB
  db.prepare(
    "DELETE FROM recipes WHERE id IN ('recipe-seed-1', 'recipe-seed-2', 'recipe-seed-3')"
  ).run();

  const space = db
    .prepare("SELECT id, partner_b_name, partner_a_id FROM couple_spaces LIMIT 1")
    .get() as
    | { id: string; partner_b_name: string; partner_a_id: string }
    | undefined;
  if (!space) return;

  const coupleId = space.id;
  const chefName = space.partner_b_name || "Her";
  const createdBy = space.partner_a_id || "partner-a-001";
  const now = new Date().toISOString();

  // Initial 7 dishes built from the 8 uploaded food photographs (no invented ingredients or methods)
  const dishes = [
    {
      id: "recipe-pomfret-roast",
      name: "Pomfret Fish Roast",
      description:
        "Crisp pan-roasted pomfret finished with a squeeze of fresh lime — from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000062232.jpg",
      category: "Seafood",
      tags: ["Seafood", "Bengali Specialities", "Indian Cuisine"],
      cuisine: "Bengali",
      difficulty: "Medium",
      prepTime: 20,
      cookTime: 20,
      servings: 2,
      cookedDate: null,
      isFavorite: 1,
      cookAgain: 1,
      notes: "Recipe details coming soon — tap Edit Recipe whenever you want to jot down your exact spice paste.",
      images: [
        {
          id: "rec-img-pomfret-1",
          url: "couple-recipes/seed/1000062232.jpg",
          caption: "Pomfret Fish Roast plated with fresh lime",
        },
      ],
    },
    {
      id: "recipe-gondhoraj-chicken",
      name: "Gondhoraj Chicken",
      description:
        "Fragrant chicken simmered with Gondhoraj lime slices and aromatic citrus leaves — from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000064083.jpg",
      category: "Bengali Specialities",
      tags: ["Bengali Specialities", "Chicken", "Indian Cuisine"],
      cuisine: "Bengali",
      difficulty: "Medium",
      prepTime: 25,
      cookTime: 30,
      servings: 2,
      cookedDate: null,
      isFavorite: 1,
      cookAgain: 1,
      notes: "Recipe details coming soon — add your marinade notes and Gondhoraj tips anytime.",
      images: [
        {
          id: "rec-img-gondhoraj-1",
          url: "couple-recipes/seed/1000064083.jpg",
          caption: "Gondhoraj Chicken finished with fresh lime slices and leaves",
        },
      ],
    },
    {
      id: "recipe-creamy-pasta",
      name: "Creamy Pasta",
      description:
        "Comforting fusilli coated in a velvety cream sauce with vegetables and generous grated cheese — from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000064834.jpg",
      category: "Pasta & Italian",
      tags: ["Pasta & Italian"],
      cuisine: "Italian",
      difficulty: "Easy",
      prepTime: 15,
      cookTime: 20,
      servings: 2,
      cookedDate: null,
      isFavorite: 1,
      cookAgain: 1,
      notes: "Recipe details coming soon — add your sauce ratio and cheese blend when you make it next.",
      images: [
        {
          id: "rec-img-pasta-1",
          url: "couple-recipes/seed/1000064834.jpg",
          caption: "Creamy fusilli topped with freshly grated cheese",
        },
      ],
    },
    {
      id: "recipe-chicken-stirfry",
      name: "Homemade Chicken Stir-fry",
      description:
        "Glossy, flavourful pan-tossed chicken finished with fresh chopped spring onions — documented across two photo frames from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000065651.jpg",
      category: "Chinese & Indo-Chinese",
      tags: ["Chinese & Indo-Chinese", "Chicken"],
      cuisine: "Indo-Chinese",
      difficulty: "Easy",
      prepTime: 20,
      cookTime: 15,
      servings: 2,
      cookedDate: null,
      isFavorite: 0,
      cookAgain: 1,
      notes: "Recipe details coming soon — both uploaded photo variations are saved together here.",
      images: [
        {
          id: "rec-img-stirfry-1",
          url: "couple-recipes/seed/1000065651.jpg",
          caption: "Homemade Chicken Stir-fry — photo variation 1",
        },
        {
          id: "rec-img-stirfry-2",
          url: "couple-recipes/seed/1000065652.jpg",
          caption: "Homemade Chicken Stir-fry — photo variation 2",
        },
      ],
    },
    {
      id: "recipe-pan-fried-noodles",
      name: "Pan-fried Noodles",
      description:
        "Pan-fried noodles topped with glossy sautéed vegetables in a rich savoury sauce — from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000070579.jpg",
      category: "Chinese & Indo-Chinese",
      tags: ["Chinese & Indo-Chinese"],
      cuisine: "Indo-Chinese",
      difficulty: "Medium",
      prepTime: 20,
      cookTime: 20,
      servings: 2,
      cookedDate: null,
      isFavorite: 0,
      cookAgain: 0,
      notes: "Recipe details coming soon — edit anytime to add the sauce and veggie mix.",
      images: [
        {
          id: "rec-img-noodles-1",
          url: "couple-recipes/seed/1000070579.jpg",
          caption: "Pan-fried Noodles with sautéed carrots and capsicum",
        },
      ],
    },
    {
      id: "recipe-basanti-pulao-kasha",
      name: "Basanti Pulao & Chicken Kasha",
      description:
        "Golden aromatic Basanti Pulao paired with rich, slow-cooked Chicken Kasha — from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000074335.jpg",
      category: "Bengali Specialities",
      tags: ["Bengali Specialities", "Indian Cuisine", "Chicken"],
      cuisine: "Bengali",
      difficulty: "Project",
      prepTime: 30,
      cookTime: 45,
      servings: 2,
      cookedDate: "2025-06-02",
      isFavorite: 1,
      cookAgain: 1,
      notes: "Recipe details coming soon — date shown in the original photo collage (editable anytime).",
      images: [
        {
          id: "rec-img-basanti-1",
          url: "couple-recipes/seed/1000074335.jpg",
          caption: "Basanti Pulao & Chicken Kasha plated together",
        },
      ],
    },
    {
      id: "recipe-creamy-chicken-mushroom",
      name: "Creamy Chicken & Mushroom",
      description:
        "Golden seared chicken and sliced mushrooms nestled in a rich, creamy pan sauce — from her past cooking collection.",
      coverPhotoPath: "couple-recipes/seed/1000054496.jpg",
      category: "Chicken",
      tags: ["Chicken", "Pasta & Italian"],
      cuisine: "Continental",
      difficulty: "Medium",
      prepTime: 15,
      cookTime: 25,
      servings: 2,
      cookedDate: null,
      isFavorite: 0,
      cookAgain: 1,
      notes: "Recipe details coming soon — tap Edit Recipe to add exact ingredients and steps.",
      images: [
        {
          id: "rec-img-mushroom-1",
          url: "couple-recipes/seed/1000054496.jpg",
          caption: "Creamy Chicken & Mushroom simmering in the pan",
        },
      ],
    },
  ];

  const insertRecipe = db.prepare(
    `INSERT INTO recipes (
      id, couple_id, name, description, cover_photo_path,
      prep_time_minutes, cook_time_minutes, servings, difficulty,
      category, tags_json, cuisine, personal_notes,
      cooked_date, cooked_by, is_past_collection, cook_again,
      is_favorite, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`
  );

  const insertImage = db.prepare(
    `INSERT INTO recipe_images (id, recipe_id, image_url, caption, display_order, is_seed)
     VALUES (?, ?, ?, ?, ?, 1)`
  );

  for (const d of dishes) {
    insertRecipe.run(
      d.id,
      coupleId,
      d.name,
      d.description,
      d.coverPhotoPath,
      d.prepTime,
      d.cookTime,
      d.servings,
      d.difficulty,
      d.category,
      JSON.stringify(d.tags),
      d.cuisine,
      d.notes,
      d.cookedDate,
      chefName,
      d.cookAgain,
      d.isFavorite,
      createdBy,
      now,
      now
    );

    d.images.forEach((img, idx) => {
      insertImage.run(img.id, d.id, img.url, img.caption, idx);
    });
  }

  // Seed initial Food Journal entries from her past collection
  const existingJournal = db
    .prepare("SELECT id FROM cooking_journal LIMIT 1")
    .get() as { id: string } | undefined;
  if (!existingJournal) {
    const insertJournal = db.prepare(
      `INSERT INTO cooking_journal (
        id, couple_id, recipe_id, recipe_title, cooked_date, cooked_by, photo_path, rating, notes, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertJournal.run(
      "journal-seed-1",
      coupleId,
      "recipe-basanti-pulao-kasha",
      "Basanti Pulao & Chicken Kasha",
      "2025-06-02",
      chefName,
      "couple-recipes/seed/1000074335.jpg",
      5,
      "Golden Basanti Pulao with rich Chicken Kasha from her past cooking collection.",
      createdBy,
      now
    );
    insertJournal.run(
      "journal-seed-2",
      coupleId,
      "recipe-pomfret-roast",
      "Pomfret Fish Roast",
      "2025-05-18",
      chefName,
      "couple-recipes/seed/1000062232.jpg",
      5,
      "Crisp roasted pomfret with fresh lime — definitely cooking this together again.",
      createdBy,
      now
    );
  }

  // Seed initial Cooking Bucket List items
  const existingBucket = db
    .prepare("SELECT id FROM recipe_bucket_list LIMIT 1")
    .get() as { id: string } | undefined;
  if (!existingBucket) {
    const insertBucket = db.prepare(
      `INSERT INTO recipe_bucket_list (
        id, couple_id, title, description, completed, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    insertBucket.run(
      "bucket-seed-1",
      coupleId,
      "Cook Basanti Pulao & Chicken Kasha side by side",
      "Write down every spice measurement together while making it from scratch.",
      0,
      createdBy,
      now
    );
    insertBucket.run(
      "bucket-seed-2",
      coupleId,
      "Fresh homemade pasta night",
      "Roll pasta dough together on a quiet weekend evening.",
      0,
      createdBy,
      now
    );
    insertBucket.run(
      "bucket-seed-3",
      coupleId,
      "Recreate Pomfret Fish Roast",
      "Pair it with warm steamed rice and sliced lime.",
      0,
      createdBy,
      now
    );
  }
}

function migrateLegacyPublicPaths(db: DatabaseSyncType) {
  // Replace any legacy /images/our-memories/* or /images/recipes/* paths with private media paths
  const photoRows = db
    .prepare("SELECT id, storage_path, size_bytes FROM memory_photos")
    .all() as { id: string; storage_path: string; size_bytes: number }[];
  const updPhoto = db.prepare(
    "UPDATE memory_photos SET storage_path = ?, bucket_name = ?, size_bytes = ? WHERE id = ?"
  );

  for (const row of photoRows) {
    let nextPath = row.storage_path;
    if (nextPath.startsWith("/images/our-memories/")) {
      nextPath = `couple-memories/seed/${nextPath.slice("/images/our-memories/".length)}`;
    }
    let size = Number(row.size_bytes || 0);
    if (size === 0 && nextPath.startsWith("couple-memories/seed/")) {
      const p = path.join(
        process.cwd(),
        "private-assets",
        "couple-memories",
        nextPath.slice("couple-memories/seed/".length)
      );
      if (fs.existsSync(p)) size = fs.statSync(p).size;
    }
    if (nextPath !== row.storage_path || size !== row.size_bytes) {
      updPhoto.run(nextPath, "couple-memories", size, row.id);
    }
  }

  const recipeRows = db
    .prepare("SELECT id, cover_photo_path, cover_size_bytes FROM recipes")
    .all() as {
      id: string;
      cover_photo_path: string | null;
      cover_size_bytes: number;
    }[];
  const updRecipe = db.prepare(
    "UPDATE recipes SET cover_photo_path = ?, cover_size_bytes = ? WHERE id = ?"
  );
  for (const row of recipeRows) {
    if (!row.cover_photo_path) continue;
    let nextPath = row.cover_photo_path;
    if (nextPath.startsWith("/images/recipes/")) {
      nextPath = `couple-recipes/seed/${nextPath.slice("/images/recipes/".length)}`;
    }
    let size = Number(row.cover_size_bytes || 0);
    if (size === 0 && nextPath.startsWith("couple-recipes/seed/")) {
      const p = path.join(
        process.cwd(),
        "private-assets",
        "couple-recipes",
        nextPath.slice("couple-recipes/seed/".length)
      );
      if (fs.existsSync(p)) size = fs.statSync(p).size;
    }
    if (nextPath !== row.cover_photo_path || size !== row.cover_size_bytes) {
      updRecipe.run(nextPath, size, row.id);
    }
  }

  const recImgRows = db
    .prepare("SELECT id, image_url, size_bytes FROM recipe_images")
    .all() as { id: string; image_url: string; size_bytes: number }[];
  const updRecImg = db.prepare(
    "UPDATE recipe_images SET image_url = ?, bucket_name = ?, size_bytes = ? WHERE id = ?"
  );
  for (const row of recImgRows) {
    let nextPath = row.image_url;
    if (nextPath.startsWith("/images/recipes/")) {
      nextPath = `couple-recipes/seed/${nextPath.slice("/images/recipes/".length)}`;
    }
    let size = Number(row.size_bytes || 0);
    if (size === 0 && nextPath.startsWith("couple-recipes/seed/")) {
      const p = path.join(
        process.cwd(),
        "private-assets",
        "couple-recipes",
        nextPath.slice("couple-recipes/seed/".length)
      );
      if (fs.existsSync(p)) size = fs.statSync(p).size;
    }
    if (nextPath !== row.image_url || size !== row.size_bytes) {
      updRecImg.run(nextPath, "couple-recipes", size, row.id);
    }
  }

  const journalRows = db
    .prepare("SELECT id, photo_path FROM cooking_journal WHERE photo_path IS NOT NULL")
    .all() as { id: string; photo_path: string }[];
  const updJournal = db.prepare(
    "UPDATE cooking_journal SET photo_path = ? WHERE id = ?"
  );
  for (const row of journalRows) {
    if (row.photo_path.startsWith("/images/recipes/")) {
      updJournal.run(
        `couple-recipes/seed/${row.photo_path.slice("/images/recipes/".length)}`,
        row.id
      );
    }
  }
}

function syncPartnerAccountsFromEnv(db: DatabaseSyncType) {
  const emailA = process.env.PARTNER_A_EMAIL?.trim().toLowerCase();
  const passA = process.env.PARTNER_A_PASSWORD;
  const nameA = process.env.PARTNER_A_NAME?.trim();

  const emailB = process.env.PARTNER_B_EMAIL?.trim().toLowerCase();
  const passB = process.env.PARTNER_B_PASSWORD;
  const nameB = process.env.PARTNER_B_NAME?.trim();

  if (emailA && passA) {
    db.prepare(
      "UPDATE users SET email = ?, display_name = COALESCE(?, display_name), password_hash = ? WHERE role = 'partner_a'"
    ).run(emailA, nameA || null, hashPassword(passA));
    db.prepare(
      "UPDATE couple_spaces SET partner_a_email = ?, partner_a_name = COALESCE(?, partner_a_name)"
    ).run(emailA, nameA || null);
  }

  if (emailB && passB) {
    db.prepare(
      "UPDATE users SET email = ?, display_name = COALESCE(?, display_name), password_hash = ? WHERE role = 'partner_b'"
    ).run(emailB, nameB || null, hashPassword(passB));
    db.prepare(
      "UPDATE couple_spaces SET partner_b_email = ?, partner_b_name = COALESCE(?, partner_b_name)"
    ).run(emailB, nameB || null);
  }
}

function ensureChristmasLetterSeed(db: DatabaseSyncType) {
  db.prepare(
    "UPDATE couple_spaces SET christmas_letter_content = ? WHERE TRIM(COALESCE(christmas_letter_content, '')) = ''"
  ).run(DEFAULT_CHRISTMAS_LETTER_CONTENT);
}
