import crypto from "node:crypto";
import { isSupabaseConfigured, verifyPassword } from "@/lib/auth";
import { getLocalDb } from "@/lib/local-db";
import { deletePrivateFile } from "@/lib/storage";
import {
  DEFAULT_CHRISTMAS_LETTER_CONTENT,
} from "@/lib/constants";
import type {
  AuthUser,
  CookingJournalEntry,
  CoupleSpace,
  HeartbreakNotebookEntry,
  Memory,
  MemoryPhoto,
  NotebookEntryStatus,
  NoteCategory,
  PersonalNote,
  Recipe,
  RecipeBucketItem,
  RecipeCategory,
  RecipeDifficulty,
  RecipeImage,
  RecipeRating,
} from "@/types/journal";

function resolvePhotoUrl(storagePath: string): string {
  if (!storagePath) return "";
  if (storagePath.startsWith("/api/media/")) return storagePath;
  if (storagePath.startsWith("/images/our-memories/")) {
    return `/api/media/couple-memories/seed/${storagePath.slice("/images/our-memories/".length)}`;
  }
  if (storagePath.startsWith("/images/recipes/")) {
    return `/api/media/couple-recipes/seed/${storagePath.slice("/images/recipes/".length)}`;
  }
  if (
    storagePath.startsWith("couple-memories/") ||
    storagePath.startsWith("couple-recipes/") ||
    storagePath.startsWith("couple-documents/") ||
    storagePath.startsWith("uploads/")
  ) {
    return `/api/media/${storagePath}`;
  }
  return `/api/media/couple-memories/${storagePath}`;
}

export function authenticateLocalUser(
  email: string,
  password: string
): AuthUser | null {
  const db = getLocalDb();
  const row = db
    .prepare(
      `SELECT id, email, display_name, password_hash, role, couple_id
       FROM users WHERE LOWER(email) = LOWER(?)`
    )
    .get(email.trim()) as
    | {
        id: string;
        email: string;
        display_name: string;
        password_hash: string;
        role: "partner_a" | "partner_b";
        couple_id: string;
      }
    | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    coupleId: row.couple_id,
  };
}

export async function getCoupleSpace(coupleId: string): Promise<CoupleSpace | null> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("couple_spaces")
      .select("*")
      .eq("id", coupleId)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      title: data.title,
      partnerAEmail: data.partner_a_email,
      partnerBEmail: data.partner_b_email,
      partnerAName: "You",
      partnerBName: "My Love",
      relationshipStartDate: data.relationship_start_date,
      welcomeMessage: data.welcome_message,
      letterTitle: data.letter_title,
      letterContent: data.letter_content,
      christmasLetterContent:
        data.christmas_letter_content || DEFAULT_CHRISTMAS_LETTER_CONTENT,
      updatedAt: data.updated_at,
    };
  }

  const db = getLocalDb();
  const row = db
    .prepare("SELECT * FROM couple_spaces WHERE id = ?")
    .get(coupleId) as Record<string, string> | undefined;
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    partnerAEmail: row.partner_a_email,
    partnerBEmail: row.partner_b_email,
    partnerAName: row.partner_a_name,
    partnerBName: row.partner_b_name,
    relationshipStartDate: row.relationship_start_date,
    welcomeMessage: row.welcome_message,
    letterTitle: row.letter_title,
    letterContent: row.letter_content,
    christmasLetterContent:
      row.christmas_letter_content || DEFAULT_CHRISTMAS_LETTER_CONTENT,
    updatedAt: row.updated_at,
  };
}

export async function updateCoupleSpace(
  coupleId: string,
  patch: Partial<
    Pick<
      CoupleSpace,
      | "title"
      | "relationshipStartDate"
      | "welcomeMessage"
      | "letterTitle"
      | "letterContent"
      | "christmasLetterContent"
      | "partnerAName"
      | "partnerBName"
    >
  >
): Promise<CoupleSpace | null> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const updateData: Record<string, string> = { updated_at: now };
    if (patch.title !== undefined) updateData.title = patch.title;
    if (patch.relationshipStartDate !== undefined)
      updateData.relationship_start_date = patch.relationshipStartDate;
    if (patch.welcomeMessage !== undefined)
      updateData.welcome_message = patch.welcomeMessage;
    if (patch.letterTitle !== undefined) updateData.letter_title = patch.letterTitle;
    if (patch.letterContent !== undefined)
      updateData.letter_content = patch.letterContent;
    if (patch.christmasLetterContent !== undefined)
      updateData.christmas_letter_content = patch.christmasLetterContent;
    await supabase.from("couple_spaces").update(updateData).eq("id", coupleId);
    return getCoupleSpace(coupleId);
  }

  const current = await getCoupleSpace(coupleId);
  if (!current) return null;

  const db = getLocalDb();
  db.prepare(
    `UPDATE couple_spaces SET
      title = ?,
      relationship_start_date = ?,
      welcome_message = ?,
      letter_title = ?,
      letter_content = ?,
      christmas_letter_content = ?,
      partner_a_name = ?,
      partner_b_name = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    patch.title ?? current.title,
    patch.relationshipStartDate ?? current.relationshipStartDate,
    patch.welcomeMessage ?? current.welcomeMessage,
    patch.letterTitle ?? current.letterTitle,
    patch.letterContent ?? current.letterContent,
    patch.christmasLetterContent ?? current.christmasLetterContent,
    patch.partnerAName ?? current.partnerAName,
    patch.partnerBName ?? current.partnerBName,
    now,
    coupleId
  );

  return getCoupleSpace(coupleId);
}

function mapLocalPhotoRow(row: Record<string, unknown>): MemoryPhoto {
  const storagePath = String(row.storage_path);
  return {
    id: String(row.id),
    coupleId: String(row.couple_id),
    memoryId: row.memory_id ? String(row.memory_id) : null,
    storagePath,
    url: resolvePhotoUrl(storagePath),
    caption: String(row.caption ?? ""),
    takenDate: row.taken_date ? String(row.taken_date) : null,
    category: String(row.category ?? "Everyday"),
    width: row.width !== null && row.width !== undefined ? Number(row.width) : null,
    height:
      row.height !== null && row.height !== undefined ? Number(row.height) : null,
    isSeed: Boolean(row.is_seed),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: String(row.created_at),
  };
}

export async function listMemories(coupleId: string): Promise<Memory[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data: rows } = await supabase
      .from("memories")
      .select("*, memory_photos(*)")
      .eq("couple_id", coupleId)
      .order("memory_date", { ascending: false });

    return (rows || []).map((r) => ({
      id: r.id,
      coupleId: r.couple_id,
      title: r.title,
      memoryDate: r.memory_date,
      isPlaceholderDate: Boolean(r.is_placeholder_date),
      location: r.location || "",
      description: r.description || "",
      tags: Array.isArray(r.tags) ? r.tags : [],
      isFavorite: Boolean(r.is_favorite),
      featuredSlot: r.featured_slot || null,
      photos: ((r.memory_photos as Record<string, unknown>[]) || [])
        .map(mapLocalPhotoRow)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  const db = getLocalDb();
  const memoryRows = db
    .prepare(
      "SELECT * FROM memories WHERE couple_id = ? ORDER BY memory_date DESC, created_at DESC"
    )
    .all(coupleId) as Record<string, unknown>[];

  const photoRows = db
    .prepare(
      "SELECT * FROM memory_photos WHERE couple_id = ? AND memory_id IS NOT NULL ORDER BY sort_order ASC, created_at ASC"
    )
    .all(coupleId) as Record<string, unknown>[];

  const photosByMemory = new Map<string, MemoryPhoto[]>();
  for (const p of photoRows) {
    const photo = mapLocalPhotoRow(p);
    if (!photo.memoryId) continue;
    const list = photosByMemory.get(photo.memoryId) || [];
    list.push(photo);
    photosByMemory.set(photo.memoryId, list);
  }

  return memoryRows.map((m) => ({
    id: String(m.id),
    coupleId: String(m.couple_id),
    title: String(m.title),
    memoryDate: String(m.memory_date),
    isPlaceholderDate: Boolean(m.is_placeholder_date),
    location: String(m.location ?? ""),
    description: String(m.description ?? ""),
    tags: JSON.parse(String(m.tags_json || "[]")) as string[],
    isFavorite: Boolean(m.is_favorite),
    featuredSlot: (m.featured_slot as Memory["featuredSlot"]) || null,
    photos: photosByMemory.get(String(m.id)) || [],
    createdBy: m.created_by ? String(m.created_by) : null,
    createdAt: String(m.created_at),
    updatedAt: String(m.updated_at),
  }));
}

export async function getMemoryById(
  coupleId: string,
  id: string
): Promise<Memory | null> {
  const all = await listMemories(coupleId);
  return all.find((m) => m.id === id) || null;
}

export interface MemoryPhotoInput {
  id?: string;
  storagePath: string;
  caption: string;
  category?: string;
  width?: number | null;
  height?: number | null;
}

export interface CreateMemoryInput {
  title: string;
  memoryDate: string;
  isPlaceholderDate?: boolean;
  location: string;
  description: string;
  tags: string[];
  isFavorite: boolean;
  photos: MemoryPhotoInput[];
}

export async function createMemory(
  coupleId: string,
  userId: string,
  input: CreateMemoryInput
): Promise<Memory> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase.from("memories").insert({
      id,
      couple_id: coupleId,
      title: input.title,
      memory_date: input.memoryDate,
      is_placeholder_date: Boolean(input.isPlaceholderDate),
      location: input.location,
      description: input.description,
      tags: input.tags,
      is_favorite: input.isFavorite,
      created_by: userId,
    });
    if (error) throw new Error(error.message);

    if (input.photos.length > 0) {
      await supabase.from("memory_photos").insert(
        input.photos.map((p, idx) => ({
          id: crypto.randomUUID(),
          couple_id: coupleId,
          memory_id: id,
          storage_path: p.storagePath,
          caption: p.caption || "",
          taken_date: input.memoryDate,
          category: p.category || input.tags[0] || "Everyday",
          width: p.width ?? null,
          height: p.height ?? null,
          sort_order: idx,
          created_by: userId,
        }))
      );
    }
    const created = await getMemoryById(coupleId, id);
    if (!created) throw new Error("Failed to load created memory");
    return created;
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO memories (
      id, couple_id, title, memory_date, is_placeholder_date, location,
      description, tags_json, is_favorite, featured_slot, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`
  ).run(
    id,
    coupleId,
    input.title.trim(),
    input.memoryDate,
    input.isPlaceholderDate ? 1 : 0,
    input.location.trim(),
    input.description.trim(),
    JSON.stringify(input.tags),
    input.isFavorite ? 1 : 0,
    userId,
    now,
    now
  );

  const insertPhoto = db.prepare(
    `INSERT INTO memory_photos (
      id, couple_id, memory_id, storage_path, caption, taken_date,
      category, width, height, is_seed, sort_order, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
  );

  input.photos.forEach((p, idx) => {
    insertPhoto.run(
      crypto.randomUUID(),
      coupleId,
      id,
      p.storagePath,
      p.caption || "",
      input.memoryDate,
      p.category || input.tags[0] || "Everyday",
      p.width ?? null,
      p.height ?? null,
      idx,
      userId,
      now
    );
  });

  const created = await getMemoryById(coupleId, id);
  if (!created) throw new Error("Failed to load created memory");
  return created;
}

export interface UpdateMemoryInput {
  title?: string;
  memoryDate?: string;
  isPlaceholderDate?: boolean;
  location?: string;
  description?: string;
  tags?: string[];
  isFavorite?: boolean;
  photos?: MemoryPhotoInput[];
}

export async function updateMemory(
  coupleId: string,
  id: string,
  userId: string,
  input: UpdateMemoryInput
): Promise<Memory | null> {
  const existing = await getMemoryById(coupleId, id);
  if (!existing) return null;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    await supabase
      .from("memories")
      .update({
        title: input.title ?? existing.title,
        memory_date: input.memoryDate ?? existing.memoryDate,
        is_placeholder_date:
          input.isPlaceholderDate !== undefined
            ? input.isPlaceholderDate
            : existing.isPlaceholderDate,
        location: input.location ?? existing.location,
        description: input.description ?? existing.description,
        tags: input.tags ?? existing.tags,
        is_favorite:
          input.isFavorite !== undefined ? input.isFavorite : existing.isFavorite,
        updated_at: now,
      })
      .eq("id", id)
      .eq("couple_id", coupleId);

    if (input.photos) {
      const keepIds = new Set(input.photos.map((p) => p.id).filter(Boolean));
      for (const oldPhoto of existing.photos) {
        if (!keepIds.has(oldPhoto.id)) {
          await supabase.from("memory_photos").delete().eq("id", oldPhoto.id);
          await deletePrivateFile(oldPhoto.storagePath);
        }
      }
      for (let i = 0; i < input.photos.length; i++) {
        const p = input.photos[i];
        if (p.id && existing.photos.some((ep) => ep.id === p.id)) {
          await supabase
            .from("memory_photos")
            .update({
              caption: p.caption,
              taken_date: input.memoryDate ?? existing.memoryDate,
              sort_order: i,
            })
            .eq("id", p.id);
        } else {
          await supabase.from("memory_photos").insert({
            id: crypto.randomUUID(),
            couple_id: coupleId,
            memory_id: id,
            storage_path: p.storagePath,
            caption: p.caption || "",
            taken_date: input.memoryDate ?? existing.memoryDate,
            category: p.category || (input.tags ?? existing.tags)[0] || "Everyday",
            width: p.width ?? null,
            height: p.height ?? null,
            sort_order: i,
            created_by: userId,
          });
        }
      }
    }
    return getMemoryById(coupleId, id);
  }

  const db = getLocalDb();
  const nextDate = input.memoryDate ?? existing.memoryDate;
  const nextIsPlaceholder =
    input.isPlaceholderDate !== undefined
      ? input.isPlaceholderDate
      : input.memoryDate && input.memoryDate !== existing.memoryDate
        ? false
        : existing.isPlaceholderDate;

  db.prepare(
    `UPDATE memories SET
      title = ?,
      memory_date = ?,
      is_placeholder_date = ?,
      location = ?,
      description = ?,
      tags_json = ?,
      is_favorite = ?,
      updated_at = ?
     WHERE id = ? AND couple_id = ?`
  ).run(
    (input.title ?? existing.title).trim(),
    nextDate,
    nextIsPlaceholder ? 1 : 0,
    (input.location ?? existing.location).trim(),
    (input.description ?? existing.description).trim(),
    JSON.stringify(input.tags ?? existing.tags),
    (input.isFavorite !== undefined ? input.isFavorite : existing.isFavorite)
      ? 1
      : 0,
    now,
    id,
    coupleId
  );

  if (input.photos) {
    const keepIds = new Set(input.photos.map((p) => p.id).filter(Boolean));
    for (const oldPhoto of existing.photos) {
      if (!keepIds.has(oldPhoto.id)) {
        db.prepare("DELETE FROM memory_photos WHERE id = ? AND couple_id = ?").run(
          oldPhoto.id,
          coupleId
        );
        if (!oldPhoto.isSeed) {
          await deletePrivateFile(oldPhoto.storagePath);
        }
      }
    }

    const updatePhotoStmt = db.prepare(
      `UPDATE memory_photos SET caption = ?, taken_date = ?, sort_order = ?
       WHERE id = ? AND couple_id = ?`
    );
    const insertPhotoStmt = db.prepare(
      `INSERT INTO memory_photos (
        id, couple_id, memory_id, storage_path, caption, taken_date,
        category, width, height, is_seed, sort_order, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
    );

    input.photos.forEach((p, idx) => {
      if (p.id && existing.photos.some((ep) => ep.id === p.id)) {
        updatePhotoStmt.run(p.caption || "", nextDate, idx, p.id, coupleId);
      } else {
        insertPhotoStmt.run(
          crypto.randomUUID(),
          coupleId,
          id,
          p.storagePath,
          p.caption || "",
          nextDate,
          p.category || (input.tags ?? existing.tags)[0] || "Everyday",
          p.width ?? null,
          p.height ?? null,
          idx,
          userId,
          now
        );
      }
    });
  }

  return getMemoryById(coupleId, id);
}

export async function deleteMemory(coupleId: string, id: string): Promise<boolean> {
  const existing = await getMemoryById(coupleId, id);
  if (!existing) return false;

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    for (const p of existing.photos) {
      await supabase.from("memory_photos").delete().eq("id", p.id);
      if (!p.isSeed) await deletePrivateFile(p.storagePath);
    }
    const { error } = await supabase
      .from("memories")
      .delete()
      .eq("id", id)
      .eq("couple_id", coupleId);
    return !error;
  }

  const db = getLocalDb();
  for (const p of existing.photos) {
    db.prepare("DELETE FROM memory_photos WHERE id = ? AND couple_id = ?").run(
      p.id,
      coupleId
    );
    if (!p.isSeed) {
      await deletePrivateFile(p.storagePath);
    }
  }
  const result = db
    .prepare("DELETE FROM memories WHERE id = ? AND couple_id = ?")
    .run(id, coupleId);
  return Number(result.changes) > 0;
}

export async function listGalleryPhotos(coupleId: string): Promise<MemoryPhoto[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("memory_photos")
      .select("*")
      .eq("couple_id", coupleId)
      .order("taken_date", { ascending: false });
    return (data || []).map(mapLocalPhotoRow);
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      `SELECT * FROM memory_photos
       WHERE couple_id = ?
       ORDER BY COALESCE(taken_date, created_at) DESC, sort_order ASC, created_at DESC`
    )
    .all(coupleId) as Record<string, unknown>[];
  return rows.map(mapLocalPhotoRow);
}

export async function createGalleryPhoto(
  coupleId: string,
  userId: string,
  input: {
    storagePath: string;
    caption: string;
    takenDate: string | null;
    category: string;
    width: number | null;
    height: number | null;
    memoryId?: string | null;
  }
): Promise<MemoryPhoto> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data, error } = await supabase
      .from("memory_photos")
      .insert({
        id,
        couple_id: coupleId,
        memory_id: input.memoryId ?? null,
        storage_path: input.storagePath,
        caption: input.caption,
        taken_date: input.takenDate,
        category: input.category,
        width: input.width,
        height: input.height,
        is_seed: false,
        sort_order: 0,
        created_by: userId,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapLocalPhotoRow(data);
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO memory_photos (
      id, couple_id, memory_id, storage_path, caption, taken_date,
      category, width, height, is_seed, sort_order, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`
  ).run(
    id,
    coupleId,
    input.memoryId ?? null,
    input.storagePath,
    input.caption.trim(),
    input.takenDate,
    input.category.trim() || "Everyday",
    input.width,
    input.height,
    userId,
    now
  );

  const row = db
    .prepare("SELECT * FROM memory_photos WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return mapLocalPhotoRow(row);
}

export async function updateGalleryPhoto(
  coupleId: string,
  id: string,
  patch: { caption?: string; takenDate?: string | null; category?: string }
): Promise<MemoryPhoto | null> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const updateData: Record<string, unknown> = {};
    if (patch.caption !== undefined) updateData.caption = patch.caption;
    if (patch.takenDate !== undefined) updateData.taken_date = patch.takenDate;
    if (patch.category !== undefined) updateData.category = patch.category;
    const { data } = await supabase
      .from("memory_photos")
      .update(updateData)
      .eq("id", id)
      .eq("couple_id", coupleId)
      .select()
      .maybeSingle();
    return data ? mapLocalPhotoRow(data) : null;
  }

  const db = getLocalDb();
  const existing = db
    .prepare("SELECT * FROM memory_photos WHERE id = ? AND couple_id = ?")
    .get(id, coupleId) as Record<string, unknown> | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE memory_photos SET caption = ?, taken_date = ?, category = ?
     WHERE id = ? AND couple_id = ?`
  ).run(
    patch.caption !== undefined ? patch.caption.trim() : String(existing.caption),
    patch.takenDate !== undefined
      ? patch.takenDate
      : existing.taken_date
        ? String(existing.taken_date)
        : null,
    patch.category !== undefined
      ? patch.category.trim()
      : String(existing.category),
    id,
    coupleId
  );

  const updated = db
    .prepare("SELECT * FROM memory_photos WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return mapLocalPhotoRow(updated);
}

export async function deleteGalleryPhoto(
  coupleId: string,
  id: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("memory_photos")
      .select("*")
      .eq("id", id)
      .eq("couple_id", coupleId)
      .maybeSingle();
    if (!data) return false;
    await supabase.from("memory_photos").delete().eq("id", id);
    if (!data.is_seed) await deletePrivateFile(data.storage_path);
    return true;
  }

  const db = getLocalDb();
  const existing = db
    .prepare("SELECT * FROM memory_photos WHERE id = ? AND couple_id = ?")
    .get(id, coupleId) as Record<string, unknown> | undefined;
  if (!existing) return false;

  db.prepare("DELETE FROM memory_photos WHERE id = ? AND couple_id = ?").run(
    id,
    coupleId
  );
  if (!existing.is_seed) {
    await deletePrivateFile(String(existing.storage_path));
  }
  return true;
}

// --- RECIPES ---

export interface RecipeImageInput {
  id?: string;
  imagePath: string;
  caption?: string;
}

export interface RecipeInput {
  name: string;
  description?: string;
  coverPhotoPath?: string | null;
  images?: RecipeImageInput[];
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: RecipeDifficulty;
  category: RecipeCategory;
  tags?: string[];
  cuisine: string;
  personalNotes: string;
  cookedDate?: string | null;
  cookedBy?: string;
  isPastCollection?: boolean;
  cookAgain?: boolean;
  isFavorite: boolean;
  ingredients: { name: string; quantity: string; unit: string }[];
  steps: { instruction: string }[];
}

export async function listRecipes(coupleId: string): Promise<Recipe[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("recipes")
      .select("*, recipe_ingredients(*), recipe_steps(*), recipe_images(*), recipe_ratings(*)")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: false });

    return (data || []).map((r) => ({
      id: r.id,
      coupleId: r.couple_id,
      name: r.name,
      description: r.description || "",
      coverPhotoPath: r.cover_photo_path,
      coverPhotoUrl: r.cover_photo_path ? resolvePhotoUrl(r.cover_photo_path) : null,
      images: ((r.recipe_images as Record<string, unknown>[]) || [])
        .map((img) => ({
          id: String(img.id),
          recipeId: String(img.recipe_id),
          imagePath: String(img.image_url),
          imageUrl: resolvePhotoUrl(String(img.image_url)),
          caption: String(img.caption ?? ""),
          displayOrder: Number(img.display_order ?? 0),
          isSeed: Boolean(img.is_seed),
        }))
        .sort((a, b) => a.displayOrder - b.displayOrder),
      prepTimeMinutes: r.prep_time_minutes,
      cookTimeMinutes: r.cook_time_minutes,
      servings: r.servings,
      difficulty: r.difficulty,
      category: r.category,
      tags: Array.isArray(r.tags) ? r.tags : [],
      cuisine: r.cuisine || "",
      personalNotes: r.personal_notes || "",
      cookedDate: r.cooked_date || null,
      cookedBy: r.cooked_by || "",
      isPastCollection: Boolean(r.is_past_collection),
      cookAgain: Boolean(r.cook_again),
      isFavorite: Boolean(r.is_favorite),
      ingredients: ((r.recipe_ingredients as Record<string, unknown>[]) || [])
        .map((ing) => ({
          id: String(ing.id),
          recipeId: String(ing.recipe_id),
          name: String(ing.name),
          quantity: String(ing.quantity ?? ""),
          unit: String(ing.unit ?? ""),
          sortOrder: Number(ing.sort_order ?? 0),
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder),
      steps: ((r.recipe_steps as Record<string, unknown>[]) || [])
        .map((s) => ({
          id: String(s.id),
          recipeId: String(s.recipe_id),
          instruction: String(s.instruction),
          stepNumber: Number(s.step_number ?? 1),
        }))
        .sort((a, b) => a.stepNumber - b.stepNumber),
      ratings: ((r.recipe_ratings as Record<string, unknown>[]) || []).map((rt) => ({
        id: String(rt.id),
        recipeId: String(rt.recipe_id),
        userId: String(rt.user_id),
        userName: String(rt.user_name ?? ""),
        rating: Number(rt.rating),
        review: String(rt.review ?? ""),
        updatedAt: String(rt.updated_at),
      })),
      createdBy: r.created_by,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  const db = getLocalDb();
  const recipeRows = db
    .prepare("SELECT * FROM recipes WHERE couple_id = ? ORDER BY created_at DESC")
    .all(coupleId) as Record<string, unknown>[];

  const ingRows = db
    .prepare("SELECT * FROM recipe_ingredients ORDER BY sort_order ASC")
    .all() as Record<string, unknown>[];
  const stepRows = db
    .prepare("SELECT * FROM recipe_steps ORDER BY step_number ASC")
    .all() as Record<string, unknown>[];
  const imgRows = db
    .prepare("SELECT * FROM recipe_images ORDER BY display_order ASC")
    .all() as Record<string, unknown>[];
  const ratingRows = db
    .prepare("SELECT * FROM recipe_ratings ORDER BY updated_at DESC")
    .all() as Record<string, unknown>[];

  return recipeRows.map((r) => {
    const id = String(r.id);
    const coverPath = r.cover_photo_path ? String(r.cover_photo_path) : null;
    const images: RecipeImage[] = imgRows
      .filter((img) => String(img.recipe_id) === id)
      .map((img) => {
        const imagePath = String(img.image_url);
        return {
          id: String(img.id),
          recipeId: id,
          imagePath,
          imageUrl: resolvePhotoUrl(imagePath),
          caption: String(img.caption ?? ""),
          displayOrder: Number(img.display_order ?? 0),
          isSeed: Boolean(img.is_seed),
        };
      });

    const ratings: RecipeRating[] = ratingRows
      .filter((rt) => String(rt.recipe_id) === id)
      .map((rt) => ({
        id: String(rt.id),
        recipeId: id,
        userId: String(rt.user_id),
        userName: String(rt.user_name ?? ""),
        rating: Number(rt.rating),
        review: String(rt.review ?? ""),
        updatedAt: String(rt.updated_at),
      }));

    return {
      id,
      coupleId: String(r.couple_id),
      name: String(r.name),
      description: String(r.description ?? ""),
      coverPhotoPath: coverPath,
      coverPhotoUrl: coverPath ? resolvePhotoUrl(coverPath) : null,
      images,
      prepTimeMinutes: Number(r.prep_time_minutes ?? 15),
      cookTimeMinutes: Number(r.cook_time_minutes ?? 20),
      servings: Number(r.servings ?? 2),
      difficulty: r.difficulty as RecipeDifficulty,
      category: r.category as RecipeCategory,
      tags: JSON.parse(String(r.tags_json || "[]")) as string[],
      cuisine: String(r.cuisine ?? ""),
      personalNotes: String(r.personal_notes ?? ""),
      cookedDate: r.cooked_date ? String(r.cooked_date) : null,
      cookedBy: String(r.cooked_by ?? ""),
      isPastCollection: Boolean(r.is_past_collection),
      cookAgain: Boolean(r.cook_again),
      isFavorite: Boolean(r.is_favorite),
      ingredients: ingRows
        .filter((ing) => String(ing.recipe_id) === id)
        .map((ing) => ({
          id: String(ing.id),
          recipeId: id,
          name: String(ing.name),
          quantity: String(ing.quantity ?? ""),
          unit: String(ing.unit ?? ""),
          sortOrder: Number(ing.sort_order ?? 0),
        })),
      steps: stepRows
        .filter((st) => String(st.recipe_id) === id)
        .map((st) => ({
          id: String(st.id),
          recipeId: id,
          instruction: String(st.instruction),
          stepNumber: Number(st.step_number ?? 1),
        })),
      ratings,
      createdBy: r.created_by ? String(r.created_by) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
}

export async function getRecipeById(
  coupleId: string,
  id: string
): Promise<Recipe | null> {
  const all = await listRecipes(coupleId);
  return all.find((r) => r.id === id) || null;
}

export async function createRecipe(
  coupleId: string,
  userId: string,
  input: RecipeInput
): Promise<Recipe> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const tags = Array.isArray(input.tags) && input.tags.length > 0 ? input.tags : [input.category];

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase.from("recipes").insert({
      id,
      couple_id: coupleId,
      name: input.name,
      description: input.description || "",
      cover_photo_path: input.coverPhotoPath ?? null,
      prep_time_minutes: input.prepTimeMinutes,
      cook_time_minutes: input.cookTimeMinutes,
      servings: input.servings,
      difficulty: input.difficulty,
      category: input.category,
      tags,
      cuisine: input.cuisine,
      personal_notes: input.personalNotes,
      cooked_date: input.cookedDate || null,
      cooked_by: input.cookedBy || "",
      is_past_collection: Boolean(input.isPastCollection),
      cook_again: Boolean(input.cookAgain),
      is_favorite: input.isFavorite,
      created_by: userId,
    });
    if (error) throw new Error(error.message);

    if (input.images && input.images.length > 0) {
      await supabase.from("recipe_images").insert(
        input.images.map((img, idx) => ({
          id: crypto.randomUUID(),
          recipe_id: id,
          image_url: img.imagePath,
          caption: img.caption || "",
          display_order: idx,
        }))
      );
    }
    if (input.ingredients.length > 0) {
      await supabase.from("recipe_ingredients").insert(
        input.ingredients.map((ing, idx) => ({
          id: crypto.randomUUID(),
          recipe_id: id,
          name: ing.name,
          quantity: ing.quantity,
          unit: ing.unit,
          sort_order: idx,
        }))
      );
    }
    if (input.steps.length > 0) {
      await supabase.from("recipe_steps").insert(
        input.steps.map((st, idx) => ({
          id: crypto.randomUUID(),
          recipe_id: id,
          instruction: st.instruction,
          step_number: idx + 1,
        }))
      );
    }
    const created = await getRecipeById(coupleId, id);
    if (!created) throw new Error("Failed to load recipe");
    return created;
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO recipes (
      id, couple_id, name, description, cover_photo_path,
      prep_time_minutes, cook_time_minutes, servings, difficulty,
      category, tags_json, cuisine, personal_notes,
      cooked_date, cooked_by, is_past_collection, cook_again,
      is_favorite, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    coupleId,
    input.name.trim(),
    (input.description || "").trim(),
    input.coverPhotoPath ?? null,
    input.prepTimeMinutes,
    input.cookTimeMinutes,
    input.servings,
    input.difficulty,
    input.category,
    JSON.stringify(tags),
    input.cuisine.trim(),
    input.personalNotes.trim(),
    input.cookedDate || null,
    (input.cookedBy || "").trim(),
    input.isPastCollection ? 1 : 0,
    input.cookAgain ? 1 : 0,
    input.isFavorite ? 1 : 0,
    userId,
    now,
    now
  );

  const imagesToSave = input.images && input.images.length > 0
    ? input.images
    : input.coverPhotoPath
      ? [{ imagePath: input.coverPhotoPath, caption: "" }]
      : [];

  const insertImage = db.prepare(
    "INSERT INTO recipe_images (id, recipe_id, image_url, caption, display_order, is_seed) VALUES (?, ?, ?, ?, ?, 0)"
  );
  imagesToSave.forEach((img, idx) => {
    if (!img.imagePath) return;
    insertImage.run(
      crypto.randomUUID(),
      id,
      img.imagePath,
      (img.caption || "").trim(),
      idx
    );
  });

  const insertIng = db.prepare(
    "INSERT INTO recipe_ingredients (id, recipe_id, name, quantity, unit, sort_order) VALUES (?, ?, ?, ?, ?, ?)"
  );
  input.ingredients.forEach((ing, idx) => {
    if (!ing.name.trim()) return;
    insertIng.run(
      crypto.randomUUID(),
      id,
      ing.name.trim(),
      ing.quantity.trim(),
      ing.unit.trim(),
      idx
    );
  });

  const insertStep = db.prepare(
    "INSERT INTO recipe_steps (id, recipe_id, instruction, step_number) VALUES (?, ?, ?, ?)"
  );
  input.steps.forEach((st, idx) => {
    if (!st.instruction.trim()) return;
    insertStep.run(crypto.randomUUID(), id, st.instruction.trim(), idx + 1);
  });

  const created = await getRecipeById(coupleId, id);
  if (!created) throw new Error("Failed to load recipe");
  return created;
}

export async function updateRecipe(
  coupleId: string,
  id: string,
  input: Partial<RecipeInput>
): Promise<Recipe | null> {
  const existing = await getRecipeById(coupleId, id);
  if (!existing) return null;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    await supabase
      .from("recipes")
      .update({
        name: input.name ?? existing.name,
        description: input.description ?? existing.description,
        cover_photo_path:
          input.coverPhotoPath !== undefined
            ? input.coverPhotoPath
            : existing.coverPhotoPath,
        prep_time_minutes: input.prepTimeMinutes ?? existing.prepTimeMinutes,
        cook_time_minutes: input.cookTimeMinutes ?? existing.cookTimeMinutes,
        servings: input.servings ?? existing.servings,
        difficulty: input.difficulty ?? existing.difficulty,
        category: input.category ?? existing.category,
        tags: input.tags ?? existing.tags,
        cuisine: input.cuisine ?? existing.cuisine,
        personal_notes: input.personalNotes ?? existing.personalNotes,
        cooked_date:
          input.cookedDate !== undefined ? input.cookedDate : existing.cookedDate,
        cooked_by: input.cookedBy ?? existing.cookedBy,
        is_past_collection:
          input.isPastCollection !== undefined
            ? input.isPastCollection
            : existing.isPastCollection,
        cook_again:
          input.cookAgain !== undefined ? input.cookAgain : existing.cookAgain,
        is_favorite:
          input.isFavorite !== undefined ? input.isFavorite : existing.isFavorite,
        updated_at: now,
      })
      .eq("id", id)
      .eq("couple_id", coupleId);

    if (input.images) {
      await supabase.from("recipe_images").delete().eq("recipe_id", id);
      if (input.images.length > 0) {
        await supabase.from("recipe_images").insert(
          input.images.map((img, idx) => ({
            id: crypto.randomUUID(),
            recipe_id: id,
            image_url: img.imagePath,
            caption: img.caption || "",
            display_order: idx,
          }))
        );
      }
    }

    if (input.ingredients) {
      await supabase.from("recipe_ingredients").delete().eq("recipe_id", id);
      if (input.ingredients.length > 0) {
        await supabase.from("recipe_ingredients").insert(
          input.ingredients.map((ing, idx) => ({
            id: crypto.randomUUID(),
            recipe_id: id,
            name: ing.name,
            quantity: ing.quantity,
            unit: ing.unit,
            sort_order: idx,
          }))
        );
      }
    }
    if (input.steps) {
      await supabase.from("recipe_steps").delete().eq("recipe_id", id);
      if (input.steps.length > 0) {
        await supabase.from("recipe_steps").insert(
          input.steps.map((st, idx) => ({
            id: crypto.randomUUID(),
            recipe_id: id,
            instruction: st.instruction,
            step_number: idx + 1,
          }))
        );
      }
    }
    return getRecipeById(coupleId, id);
  }

  const db = getLocalDb();
  const nextCover =
    input.coverPhotoPath !== undefined
      ? input.coverPhotoPath
      : existing.coverPhotoPath;

  if (
    existing.coverPhotoPath &&
    nextCover !== existing.coverPhotoPath &&
    !existing.coverPhotoPath.includes("/seed/") &&
    !(input.images && input.images.some((i) => i.imagePath === existing.coverPhotoPath))
  ) {
    await deletePrivateFile(existing.coverPhotoPath);
  }

  db.prepare(
    `UPDATE recipes SET
      name = ?, description = ?, cover_photo_path = ?, prep_time_minutes = ?, cook_time_minutes = ?,
      servings = ?, difficulty = ?, category = ?, tags_json = ?, cuisine = ?, personal_notes = ?,
      cooked_date = ?, cooked_by = ?, is_past_collection = ?, cook_again = ?,
      is_favorite = ?, updated_at = ?
     WHERE id = ? AND couple_id = ?`
  ).run(
    (input.name ?? existing.name).trim(),
    (input.description ?? existing.description).trim(),
    nextCover,
    input.prepTimeMinutes ?? existing.prepTimeMinutes,
    input.cookTimeMinutes ?? existing.cookTimeMinutes,
    input.servings ?? existing.servings,
    input.difficulty ?? existing.difficulty,
    input.category ?? existing.category,
    JSON.stringify(input.tags ?? existing.tags),
    (input.cuisine ?? existing.cuisine).trim(),
    (input.personalNotes ?? existing.personalNotes).trim(),
    input.cookedDate !== undefined ? input.cookedDate : existing.cookedDate,
    (input.cookedBy ?? existing.cookedBy).trim(),
    (input.isPastCollection !== undefined
      ? input.isPastCollection
      : existing.isPastCollection)
      ? 1
      : 0,
    (input.cookAgain !== undefined ? input.cookAgain : existing.cookAgain)
      ? 1
      : 0,
    (input.isFavorite !== undefined ? input.isFavorite : existing.isFavorite)
      ? 1
      : 0,
    now,
    id,
    coupleId
  );

  if (input.images) {
    const keepPaths = new Set(input.images.map((i) => i.imagePath));
    for (const oldImg of existing.images) {
      if (
        !keepPaths.has(oldImg.imagePath) &&
        !oldImg.isSeed &&
        !oldImg.imagePath.includes("/seed/") &&
        oldImg.imagePath !== nextCover
      ) {
        await deletePrivateFile(oldImg.imagePath);
      }
    }
    db.prepare("DELETE FROM recipe_images WHERE recipe_id = ?").run(id);
    const insertImg = db.prepare(
      "INSERT INTO recipe_images (id, recipe_id, image_url, caption, display_order, is_seed) VALUES (?, ?, ?, ?, ?, ?)"
    );
    input.images.forEach((img, idx) => {
      if (!img.imagePath) return;
      const wasSeed = existing.images.some(
        (ei) => ei.imagePath === img.imagePath && ei.isSeed
      );
      insertImg.run(
        crypto.randomUUID(),
        id,
        img.imagePath,
        (img.caption || "").trim(),
        idx,
        wasSeed ? 1 : 0
      );
    });
  }

  if (input.ingredients) {
    db.prepare("DELETE FROM recipe_ingredients WHERE recipe_id = ?").run(id);
    const insertIng = db.prepare(
      "INSERT INTO recipe_ingredients (id, recipe_id, name, quantity, unit, sort_order) VALUES (?, ?, ?, ?, ?, ?)"
    );
    input.ingredients.forEach((ing, idx) => {
      if (!ing.name.trim()) return;
      insertIng.run(
        crypto.randomUUID(),
        id,
        ing.name.trim(),
        ing.quantity.trim(),
        ing.unit.trim(),
        idx
      );
    });
  }

  if (input.steps) {
    db.prepare("DELETE FROM recipe_steps WHERE recipe_id = ?").run(id);
    const insertStep = db.prepare(
      "INSERT INTO recipe_steps (id, recipe_id, instruction, step_number) VALUES (?, ?, ?, ?)"
    );
    input.steps.forEach((st, idx) => {
      if (!st.instruction.trim()) return;
      insertStep.run(crypto.randomUUID(), id, st.instruction.trim(), idx + 1);
    });
  }

  return getRecipeById(coupleId, id);
}

export async function deleteRecipe(coupleId: string, id: string): Promise<boolean> {
  const existing = await getRecipeById(coupleId, id);
  if (!existing) return false;

  if (existing.coverPhotoPath && !existing.coverPhotoPath.includes("/seed/")) {
    await deletePrivateFile(existing.coverPhotoPath);
  }
  for (const img of existing.images) {
    if (!img.isSeed && !img.imagePath.includes("/seed/")) {
      await deletePrivateFile(img.imagePath);
    }
  }

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase
      .from("recipes")
      .delete()
      .eq("id", id)
      .eq("couple_id", coupleId);
    return !error;
  }

  const db = getLocalDb();
  const res = db
    .prepare("DELETE FROM recipes WHERE id = ? AND couple_id = ?")
    .run(id, coupleId);
  return Number(res.changes) > 0;
}

// --- RECIPE RATINGS ---

export async function upsertRecipeRating(
  coupleId: string,
  recipeId: string,
  user: AuthUser,
  rating: number,
  review: string
): Promise<Recipe | null> {
  const recipe = await getRecipeById(coupleId, recipeId);
  if (!recipe) return null;
  const now = new Date().toISOString();
  const safeRating = Math.min(5, Math.max(1, Math.round(rating)));

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    await supabase.from("recipe_ratings").upsert(
      {
        recipe_id: recipeId,
        user_id: user.id,
        user_name: user.displayName,
        rating: safeRating,
        review: review.trim(),
        updated_at: now,
      },
      { onConflict: "recipe_id,user_id" }
    );
    return getRecipeById(coupleId, recipeId);
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO recipe_ratings (id, recipe_id, user_id, user_name, rating, review, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(recipe_id, user_id) DO UPDATE SET
       user_name = excluded.user_name,
       rating = excluded.rating,
       review = excluded.review,
       updated_at = excluded.updated_at`
  ).run(
    crypto.randomUUID(),
    recipeId,
    user.id,
    user.displayName,
    safeRating,
    review.trim(),
    now
  );

  return getRecipeById(coupleId, recipeId);
}

// --- OUR FOOD JOURNAL (COOKING JOURNAL) ---

export async function listCookingJournal(
  coupleId: string
): Promise<CookingJournalEntry[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("cooking_journal")
      .select("*")
      .eq("couple_id", coupleId)
      .order("cooked_date", { ascending: false });
    return (data || []).map((row) => ({
      id: row.id,
      coupleId: row.couple_id,
      recipeId: row.recipe_id,
      recipeTitle: row.recipe_title || "",
      cookedDate: row.cooked_date,
      cookedBy: row.cooked_by || "",
      photoPath: row.photo_path,
      photoUrl: row.photo_path ? resolvePhotoUrl(row.photo_path) : null,
      rating: row.rating,
      notes: row.notes || "",
      createdAt: row.created_at,
    }));
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      "SELECT * FROM cooking_journal WHERE couple_id = ? ORDER BY cooked_date DESC, created_at DESC"
    )
    .all(coupleId) as Record<string, unknown>[];

  return rows.map((r) => {
    const photoPath = r.photo_path ? String(r.photo_path) : null;
    return {
      id: String(r.id),
      coupleId: String(r.couple_id),
      recipeId: r.recipe_id ? String(r.recipe_id) : null,
      recipeTitle: String(r.recipe_title ?? ""),
      cookedDate: String(r.cooked_date),
      cookedBy: String(r.cooked_by ?? ""),
      photoPath,
      photoUrl: photoPath ? resolvePhotoUrl(photoPath) : null,
      rating: r.rating !== null && r.rating !== undefined ? Number(r.rating) : null,
      notes: String(r.notes ?? ""),
      createdAt: String(r.created_at),
    };
  });
}

export async function createCookingJournalEntry(
  coupleId: string,
  userId: string,
  input: {
    recipeId: string | null;
    recipeTitle: string;
    cookedDate: string;
    cookedBy: string;
    photoPath: string | null;
    rating: number | null;
    notes: string;
  }
): Promise<CookingJournalEntry> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data, error } = await supabase
      .from("cooking_journal")
      .insert({
        id,
        couple_id: coupleId,
        recipe_id: input.recipeId,
        recipe_title: input.recipeTitle,
        cooked_date: input.cookedDate,
        cooked_by: input.cookedBy,
        photo_path: input.photoPath,
        rating: input.rating,
        notes: input.notes,
        created_by: userId,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      coupleId: data.couple_id,
      recipeId: data.recipe_id,
      recipeTitle: data.recipe_title || "",
      cookedDate: data.cooked_date,
      cookedBy: data.cooked_by || "",
      photoPath: data.photo_path,
      photoUrl: data.photo_path ? resolvePhotoUrl(data.photo_path) : null,
      rating: data.rating,
      notes: data.notes || "",
      createdAt: data.created_at,
    };
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO cooking_journal (
      id, couple_id, recipe_id, recipe_title, cooked_date, cooked_by, photo_path, rating, notes, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    coupleId,
    input.recipeId,
    input.recipeTitle.trim(),
    input.cookedDate,
    input.cookedBy.trim(),
    input.photoPath,
    input.rating,
    input.notes.trim(),
    userId,
    now
  );

  const row = db
    .prepare("SELECT * FROM cooking_journal WHERE id = ?")
    .get(id) as Record<string, unknown>;
  const photoPath = row.photo_path ? String(row.photo_path) : null;
  return {
    id: String(row.id),
    coupleId: String(row.couple_id),
    recipeId: row.recipe_id ? String(row.recipe_id) : null,
    recipeTitle: String(row.recipe_title ?? ""),
    cookedDate: String(row.cooked_date),
    cookedBy: String(row.cooked_by ?? ""),
    photoPath,
    photoUrl: photoPath ? resolvePhotoUrl(photoPath) : null,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    notes: String(row.notes ?? ""),
    createdAt: String(row.created_at),
  };
}

export async function deleteCookingJournalEntry(
  coupleId: string,
  id: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase
      .from("cooking_journal")
      .delete()
      .eq("id", id)
      .eq("couple_id", coupleId);
    return !error;
  }

  const db = getLocalDb();
  const res = db
    .prepare("DELETE FROM cooking_journal WHERE id = ? AND couple_id = ?")
    .run(id, coupleId);
  return Number(res.changes) > 0;
}

// --- OUR COOKING BUCKET LIST ---

export async function listRecipeBucketList(
  coupleId: string
): Promise<RecipeBucketItem[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("recipe_bucket_list")
      .select("*")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: false });
    return (data || []).map((row) => ({
      id: row.id,
      coupleId: row.couple_id,
      title: row.title,
      description: row.description || "",
      completed: Boolean(row.completed),
      createdAt: row.created_at,
    }));
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      "SELECT * FROM recipe_bucket_list WHERE couple_id = ? ORDER BY completed ASC, created_at DESC"
    )
    .all(coupleId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    coupleId: String(r.couple_id),
    title: String(r.title),
    description: String(r.description ?? ""),
    completed: Boolean(r.completed),
    createdAt: String(r.created_at),
  }));
}

export async function createRecipeBucketItem(
  coupleId: string,
  userId: string,
  input: { title: string; description: string }
): Promise<RecipeBucketItem> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data, error } = await supabase
      .from("recipe_bucket_list")
      .insert({
        id,
        couple_id: coupleId,
        title: input.title,
        description: input.description,
        completed: false,
        created_by: userId,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      coupleId: data.couple_id,
      title: data.title,
      description: data.description || "",
      completed: Boolean(data.completed),
      createdAt: data.created_at,
    };
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO recipe_bucket_list (
      id, couple_id, title, description, completed, created_by, created_at
    ) VALUES (?, ?, ?, ?, 0, ?, ?)`
  ).run(id, coupleId, input.title.trim(), input.description.trim(), userId, now);

  return {
    id,
    coupleId,
    title: input.title.trim(),
    description: input.description.trim(),
    completed: false,
    createdAt: now,
  };
}

export async function updateRecipeBucketItem(
  coupleId: string,
  id: string,
  patch: Partial<{ title: string; description: string; completed: boolean }>
): Promise<RecipeBucketItem | null> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const updateData: Record<string, unknown> = {};
    if (patch.title !== undefined) updateData.title = patch.title;
    if (patch.description !== undefined) updateData.description = patch.description;
    if (patch.completed !== undefined) updateData.completed = patch.completed;
    const { data } = await supabase
      .from("recipe_bucket_list")
      .update(updateData)
      .eq("id", id)
      .eq("couple_id", coupleId)
      .select()
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      coupleId: data.couple_id,
      title: data.title,
      description: data.description || "",
      completed: Boolean(data.completed),
      createdAt: data.created_at,
    };
  }

  const db = getLocalDb();
  const existing = db
    .prepare("SELECT * FROM recipe_bucket_list WHERE id = ? AND couple_id = ?")
    .get(id, coupleId) as Record<string, unknown> | undefined;
  if (!existing) return null;

  db.prepare(
    "UPDATE recipe_bucket_list SET title = ?, description = ?, completed = ? WHERE id = ? AND couple_id = ?"
  ).run(
    (patch.title ?? String(existing.title)).trim(),
    (patch.description ?? String(existing.description)).trim(),
    (patch.completed !== undefined
      ? patch.completed
      : Boolean(existing.completed))
      ? 1
      : 0,
    id,
    coupleId
  );

  const row = db
    .prepare("SELECT * FROM recipe_bucket_list WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return {
    id: String(row.id),
    coupleId: String(row.couple_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    completed: Boolean(row.completed),
    createdAt: String(row.created_at),
  };
}

export async function deleteRecipeBucketItem(
  coupleId: string,
  id: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase
      .from("recipe_bucket_list")
      .delete()
      .eq("id", id)
      .eq("couple_id", coupleId);
    return !error;
  }

  const db = getLocalDb();
  const res = db
    .prepare("DELETE FROM recipe_bucket_list WHERE id = ? AND couple_id = ?")
    .run(id, coupleId);
  return Number(res.changes) > 0;
}

// --- PERSONAL NOTES (LITTLE THINGS) ---

export async function listPersonalNotes(
  coupleId: string
): Promise<PersonalNote[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("personal_notes")
      .select("*")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: false });
    return (data || []).map((n) => ({
      id: n.id,
      coupleId: n.couple_id,
      category: n.category as NoteCategory,
      title: n.title,
      content: n.content,
      isCompleted: Boolean(n.is_completed),
      authorName: n.author_name || "",
      createdBy: n.created_by,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    }));
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      "SELECT * FROM personal_notes WHERE couple_id = ? ORDER BY created_at DESC"
    )
    .all(coupleId) as Record<string, unknown>[];

  return rows.map((n) => ({
    id: String(n.id),
    coupleId: String(n.couple_id),
    category: n.category as NoteCategory,
    title: String(n.title),
    content: String(n.content),
    isCompleted: Boolean(n.is_completed),
    authorName: String(n.author_name ?? ""),
    createdBy: n.created_by ? String(n.created_by) : null,
    createdAt: String(n.created_at),
    updatedAt: String(n.updated_at),
  }));
}

export async function createPersonalNote(
  coupleId: string,
  userId: string,
  input: {
    category: NoteCategory;
    title: string;
    content: string;
    isCompleted?: boolean;
    authorName: string;
  }
): Promise<PersonalNote> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data, error } = await supabase
      .from("personal_notes")
      .insert({
        id,
        couple_id: coupleId,
        category: input.category,
        title: input.title,
        content: input.content,
        is_completed: Boolean(input.isCompleted),
        author_name: input.authorName,
        created_by: userId,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      coupleId: data.couple_id,
      category: data.category as NoteCategory,
      title: data.title,
      content: data.content,
      isCompleted: Boolean(data.is_completed),
      authorName: data.author_name || "",
      createdBy: data.created_by,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO personal_notes (
      id, couple_id, category, title, content, is_completed, author_name, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    coupleId,
    input.category,
    input.title.trim(),
    input.content.trim(),
    input.isCompleted ? 1 : 0,
    input.authorName.trim(),
    userId,
    now,
    now
  );

  const row = db
    .prepare("SELECT * FROM personal_notes WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return {
    id: String(row.id),
    coupleId: String(row.couple_id),
    category: row.category as NoteCategory,
    title: String(row.title),
    content: String(row.content),
    isCompleted: Boolean(row.is_completed),
    authorName: String(row.author_name ?? ""),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function updatePersonalNote(
  coupleId: string,
  id: string,
  patch: Partial<{
    category: NoteCategory;
    title: string;
    content: string;
    isCompleted: boolean;
  }>
): Promise<PersonalNote | null> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const updateData: Record<string, unknown> = { updated_at: now };
    if (patch.category !== undefined) updateData.category = patch.category;
    if (patch.title !== undefined) updateData.title = patch.title;
    if (patch.content !== undefined) updateData.content = patch.content;
    if (patch.isCompleted !== undefined)
      updateData.is_completed = patch.isCompleted;
    const { data } = await supabase
      .from("personal_notes")
      .update(updateData)
      .eq("id", id)
      .eq("couple_id", coupleId)
      .select()
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      coupleId: data.couple_id,
      category: data.category as NoteCategory,
      title: data.title,
      content: data.content,
      isCompleted: Boolean(data.is_completed),
      authorName: data.author_name || "",
      createdBy: data.created_by,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  const db = getLocalDb();
  const existing = db
    .prepare("SELECT * FROM personal_notes WHERE id = ? AND couple_id = ?")
    .get(id, coupleId) as Record<string, unknown> | undefined;
  if (!existing) return null;

  db.prepare(
    `UPDATE personal_notes SET
      category = ?, title = ?, content = ?, is_completed = ?, updated_at = ?
     WHERE id = ? AND couple_id = ?`
  ).run(
    patch.category ?? String(existing.category),
    (patch.title ?? String(existing.title)).trim(),
    (patch.content ?? String(existing.content)).trim(),
    (patch.isCompleted !== undefined
      ? patch.isCompleted
      : Boolean(existing.is_completed))
      ? 1
      : 0,
    now,
    id,
    coupleId
  );

  const row = db
    .prepare("SELECT * FROM personal_notes WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return {
    id: String(row.id),
    coupleId: String(row.couple_id),
    category: row.category as NoteCategory,
    title: String(row.title),
    content: String(row.content),
    isCompleted: Boolean(row.is_completed),
    authorName: String(row.author_name ?? ""),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function deletePersonalNote(
  coupleId: string,
  id: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase
      .from("personal_notes")
      .delete()
      .eq("id", id)
      .eq("couple_id", coupleId);
    return !error;
  }

  const db = getLocalDb();
  const res = db
    .prepare("DELETE FROM personal_notes WHERE id = ? AND couple_id = ?")
    .run(id, coupleId);
  return Number(res.changes) > 0;
}

export interface StorageUsageSummary {
  usedBytes: number;
  limitBytes: number;
  memoriesBytes: number;
  recipesBytes: number;
  documentsBytes: number;
  fileCount: number;
}

const FREE_TIER_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GB Supabase Free limit

export async function getStorageUsage(
  coupleId: string
): Promise<StorageUsageSummary> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());

    const [memRes, recRes, docRes] = await Promise.all([
      supabase
        .from("memory_photos")
        .select("size_bytes")
        .eq("couple_id", coupleId),
      supabase
        .from("recipes")
        .select("id, recipe_images(size_bytes)")
        .eq("couple_id", coupleId),
      supabase
        .from("couple_documents")
        .select("size_bytes")
        .eq("couple_id", coupleId),
    ]);

    const memRows = (memRes.data || []) as { size_bytes?: number }[];
    const memoriesBytes = memRows.reduce(
      (sum, r) => sum + Number(r.size_bytes || 0),
      0
    );

    const recRows = (recRes.data || []) as {
      recipe_images?: { size_bytes?: number }[];
    }[];
    let recipesBytes = 0;
    let recipeFileCount = 0;
    for (const r of recRows) {
      for (const img of r.recipe_images || []) {
        recipesBytes += Number(img.size_bytes || 0);
        recipeFileCount += 1;
      }
    }

    const docRows = (docRes.data || []) as { size_bytes?: number }[];
    const documentsBytes = docRows.reduce(
      (sum, r) => sum + Number(r.size_bytes || 0),
      0
    );

    return {
      usedBytes: memoriesBytes + recipesBytes + documentsBytes,
      limitBytes: FREE_TIER_STORAGE_BYTES,
      memoriesBytes,
      recipesBytes,
      documentsBytes,
      fileCount: memRows.length + recipeFileCount + docRows.length,
    };
  }

  const db = getLocalDb();
  const memSum = db
    .prepare(
      "SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total FROM memory_photos WHERE couple_id = ?"
    )
    .get(coupleId) as { cnt: number; total: number };
  const recSum = db
    .prepare(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(ri.size_bytes), 0) AS total
       FROM recipe_images ri
       JOIN recipes r ON r.id = ri.recipe_id
       WHERE r.couple_id = ?`
    )
    .get(coupleId) as { cnt: number; total: number };

  const memoriesBytes = Number(memSum?.total || 0);
  const recipesBytes = Number(recSum?.total || 0);

  return {
    usedBytes: memoriesBytes + recipesBytes,
    limitBytes: FREE_TIER_STORAGE_BYTES,
    memoriesBytes,
    recipesBytes,
    documentsBytes: 0,
    fileCount: Number(memSum?.cnt || 0) + Number(recSum?.cnt || 0),
  };
}

// --- HEARTBREAK NOTEBOOK ("Things I Need You To Understand") ---

function mapNotebookRow(r: Record<string, unknown>): HeartbreakNotebookEntry {
  return {
    id: String(r.id),
    coupleId: String(r.couple_id),
    title: String(r.title),
    whatHappened: String(r.what_happened ?? ""),
    howItFelt: String(r.how_it_felt ?? ""),
    wishDifferently: String(r.wish_differently ?? ""),
    entryDate: r.entry_date ? String(r.entry_date) : null,
    status: (r.status === "addressed" ? "addressed" : "unresolved") as NotebookEntryStatus,
    isAcknowledged: Boolean(r.is_acknowledged),
    acknowledgedAt: r.acknowledged_at ? String(r.acknowledged_at) : null,
    partnerResponse: String(r.partner_response ?? ""),
    respondedBy: String(r.responded_by ?? ""),
    respondedAt: r.responded_at ? String(r.responded_at) : null,
    createdBy: r.created_by ? String(r.created_by) : null,
    authorName: String(r.author_name ?? ""),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function listNotebookEntries(
  coupleId: string
): Promise<HeartbreakNotebookEntry[]> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data } = await supabase
      .from("heartbreak_notebook_entries")
      .select("*")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: false });
    return (data || []).map((row) =>
      mapNotebookRow(row as Record<string, unknown>)
    );
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      `SELECT * FROM heartbreak_notebook_entries
       WHERE couple_id = ?
       ORDER BY COALESCE(entry_date, created_at) DESC, created_at DESC`
    )
    .all(coupleId) as Record<string, unknown>[];
  return rows.map(mapNotebookRow);
}

export async function createNotebookEntry(
  coupleId: string,
  user: AuthUser,
  input: {
    title: string;
    whatHappened: string;
    howItFelt: string;
    wishDifferently: string;
    entryDate: string | null;
  }
): Promise<HeartbreakNotebookEntry> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { data, error } = await supabase
      .from("heartbreak_notebook_entries")
      .insert({
        id,
        couple_id: coupleId,
        title: input.title.trim(),
        what_happened: input.whatHappened.trim(),
        how_it_felt: input.howItFelt.trim(),
        wish_differently: input.wishDifferently.trim(),
        entry_date: input.entryDate || null,
        status: "unresolved",
        is_acknowledged: false,
        author_name: user.displayName,
        created_by: user.id,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return mapNotebookRow(data as Record<string, unknown>);
  }

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO heartbreak_notebook_entries (
      id, couple_id, title, what_happened, how_it_felt, wish_differently,
      entry_date, status, is_acknowledged, author_name, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'unresolved', 0, ?, ?, ?, ?)`
  ).run(
    id,
    coupleId,
    input.title.trim(),
    input.whatHappened.trim(),
    input.howItFelt.trim(),
    input.wishDifferently.trim(),
    input.entryDate || null,
    user.displayName,
    user.id,
    now,
    now
  );

  const row = db
    .prepare("SELECT * FROM heartbreak_notebook_entries WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return mapNotebookRow(row);
}

export async function updateNotebookEntry(
  coupleId: string,
  id: string,
  user: AuthUser,
  patch: Partial<{
    title: string;
    whatHappened: string;
    howItFelt: string;
    wishDifferently: string;
    entryDate: string | null;
    status: NotebookEntryStatus;
    isAcknowledged: boolean;
    partnerResponse: string;
  }>
): Promise<HeartbreakNotebookEntry | null> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const updateData: Record<string, unknown> = { updated_at: now };
    if (patch.title !== undefined) updateData.title = patch.title.trim();
    if (patch.whatHappened !== undefined)
      updateData.what_happened = patch.whatHappened.trim();
    if (patch.howItFelt !== undefined)
      updateData.how_it_felt = patch.howItFelt.trim();
    if (patch.wishDifferently !== undefined)
      updateData.wish_differently = patch.wishDifferently.trim();
    if (patch.entryDate !== undefined)
      updateData.entry_date = patch.entryDate || null;
    if (patch.status !== undefined) updateData.status = patch.status;
    if (patch.isAcknowledged !== undefined) {
      updateData.is_acknowledged = patch.isAcknowledged;
      updateData.acknowledged_at = patch.isAcknowledged ? now : null;
    }
    if (patch.partnerResponse !== undefined) {
      updateData.partner_response = patch.partnerResponse.trim();
      updateData.responded_by = user.displayName;
      updateData.responded_at = patch.partnerResponse.trim() ? now : null;
    }
    const { data } = await supabase
      .from("heartbreak_notebook_entries")
      .update(updateData)
      .eq("id", id)
      .eq("couple_id", coupleId)
      .select()
      .maybeSingle();
    return data ? mapNotebookRow(data as Record<string, unknown>) : null;
  }

  const db = getLocalDb();
  const existingRow = db
    .prepare(
      "SELECT * FROM heartbreak_notebook_entries WHERE id = ? AND couple_id = ?"
    )
    .get(id, coupleId) as Record<string, unknown> | undefined;
  if (!existingRow) return null;
  const existing = mapNotebookRow(existingRow);

  const nextAck =
    patch.isAcknowledged !== undefined
      ? patch.isAcknowledged
      : existing.isAcknowledged;
  const nextAckAt =
    patch.isAcknowledged !== undefined
      ? patch.isAcknowledged
        ? now
        : null
      : existing.acknowledgedAt;

  const nextResponse =
    patch.partnerResponse !== undefined
      ? patch.partnerResponse.trim()
      : existing.partnerResponse;
  const nextRespondedBy =
    patch.partnerResponse !== undefined
      ? nextResponse
        ? user.displayName
        : ""
      : existing.respondedBy;
  const nextRespondedAt =
    patch.partnerResponse !== undefined
      ? nextResponse
        ? now
        : null
      : existing.respondedAt;

  db.prepare(
    `UPDATE heartbreak_notebook_entries SET
      title = ?, what_happened = ?, how_it_felt = ?, wish_differently = ?,
      entry_date = ?, status = ?, is_acknowledged = ?, acknowledged_at = ?,
      partner_response = ?, responded_by = ?, responded_at = ?, updated_at = ?
     WHERE id = ? AND couple_id = ?`
  ).run(
    (patch.title ?? existing.title).trim(),
    (patch.whatHappened ?? existing.whatHappened).trim(),
    (patch.howItFelt ?? existing.howItFelt).trim(),
    (patch.wishDifferently ?? existing.wishDifferently).trim(),
    patch.entryDate !== undefined ? patch.entryDate || null : existing.entryDate,
    patch.status ?? existing.status,
    nextAck ? 1 : 0,
    nextAckAt,
    nextResponse,
    nextRespondedBy,
    nextRespondedAt,
    now,
    id,
    coupleId
  );

  const updated = db
    .prepare("SELECT * FROM heartbreak_notebook_entries WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return mapNotebookRow(updated);
}

export async function deleteNotebookEntry(
  coupleId: string,
  id: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase
      .from("heartbreak_notebook_entries")
      .delete()
      .eq("id", id)
      .eq("couple_id", coupleId);
    return !error;
  }

  const db = getLocalDb();
  const res = db
    .prepare(
      "DELETE FROM heartbreak_notebook_entries WHERE id = ? AND couple_id = ?"
    )
    .run(id, coupleId);
  return Number(res.changes) > 0;
}
