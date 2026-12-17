import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isSupabaseConfigured } from "@/lib/auth";

export type PrivateBucket =
  | "couple-memories"
  | "couple-recipes"
  | "couple-documents";

const VALID_BUCKETS = new Set<PrivateBucket>([
  "couple-memories",
  "couple-recipes",
  "couple-documents",
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DOC_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const PRIVATE_UPLOADS_ROOT = path.join(process.cwd(), ".data", "uploads");
const PRIVATE_ASSETS_ROOT = path.join(process.cwd(), "private-assets");

export interface SavedUpload {
  bucketName: PrivateBucket;
  storagePath: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
}

export function isValidBucket(name: string): name is PrivateBucket {
  return VALID_BUCKETS.has(name as PrivateBucket);
}

export function folderToBucket(folder: string): PrivateBucket {
  if (folder === "recipes") return "couple-recipes";
  if (folder === "documents") return "couple-documents";
  return "couple-memories";
}

function detectImageSignature(
  buffer: Buffer
): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // GIF: GIF8
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return { ext: "gif", mime: "image/gif" };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export function extractImageDimensions(
  buffer: Buffer,
  mime: string
): { width: number | null; height: number | null } {
  try {
    if (mime === "image/png" && buffer.length >= 24) {
      return {
        width: buffer.readUInt32BE(16),
        height: buffer.readUInt32BE(20),
      };
    }
    if (mime === "image/gif" && buffer.length >= 10) {
      return {
        width: buffer.readUInt16LE(6),
        height: buffer.readUInt16LE(8),
      };
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < buffer.length) {
        if (buffer[i] !== 0xff) break;
        const marker = buffer[i + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return {
            height: buffer.readUInt16BE(i + 5),
            width: buffer.readUInt16BE(i + 7),
          };
        }
        const len = buffer.readUInt16BE(i + 2);
        if (len < 2) break;
        i += 2 + len;
      }
    }
    if (mime === "image/webp" && buffer.length >= 30) {
      const chunk = buffer.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X") {
        const w = 1 + buffer.readUIntLE(24, 3);
        const h = 1 + buffer.readUIntLE(27, 3);
        return { width: w, height: h };
      }
    }
  } catch {
    // ignore malformed dimensions
  }
  return { width: null, height: null };
}

export function buildMediaUrl(
  bucketName: PrivateBucket,
  objectPath: string
): string {
  const clean = objectPath.replace(/^\/+/, "");
  return `/api/media/${bucketName}/${clean}`;
}

export async function savePrivateFile(
  file: File,
  coupleId: string,
  bucketName: PrivateBucket
): Promise<SavedUpload> {
  const isDocument = bucketName === "couple-documents";
  const maxBytes = isDocument ? MAX_DOC_BYTES : MAX_IMAGE_BYTES;

  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(
      `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  let ext = "bin";
  let mime = file.type || "application/octet-stream";
  let width: number | null = null;
  let height: number | null = null;

  const detectedImg = detectImageSignature(buffer);
  if (isDocument && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    ext = "pdf";
    mime = "application/pdf";
  } else if (detectedImg) {
    if (file.type && !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      throw new Error("Only JPEG, PNG, WebP, and GIF images are supported.");
    }
    ext = detectedImg.ext;
    mime = detectedImg.mime;
    ({ width, height } = extractImageDimensions(buffer, mime));
  } else {
    throw new Error(
      isDocument
        ? "Only JPEG, PNG, WebP, and PDF files are supported."
        : "Invalid image file format. Supported: JPEG, PNG, WebP, GIF."
    );
  }

  const fileName = `${crypto.randomUUID()}.${ext}`;
  const objectPath = `${coupleId}/${fileName}`;

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    const { error } = await supabase.storage
      .from(bucketName)
      .upload(objectPath, buffer, {
        contentType: mime,
        upsert: false,
      });
    if (error) {
      throw new Error(`Storage upload failed: ${error.message}`);
    }
    return {
      bucketName,
      storagePath: `${bucketName}/${objectPath}`,
      url: buildMediaUrl(bucketName, objectPath),
      mimeType: mime,
      sizeBytes: buffer.length,
      width,
      height,
    };
  }

  const targetDir = path.join(PRIVATE_UPLOADS_ROOT, bucketName, coupleId);
  fs.mkdirSync(targetDir, { recursive: true });
  const targetFile = path.join(targetDir, fileName);
  fs.writeFileSync(targetFile, buffer);

  return {
    bucketName,
    storagePath: `${bucketName}/${objectPath}`,
    url: buildMediaUrl(bucketName, objectPath),
    mimeType: mime,
    sizeBytes: buffer.length,
    width,
    height,
  };
}

export async function deletePrivateFile(storagePath: string): Promise<void> {
  if (!storagePath || storagePath.includes("/seed/")) return;
  const clean = storagePath.replace(/^\/+/, "");
  const slashIdx = clean.indexOf("/");
  if (slashIdx <= 0) return;

  const bucketCandidate = clean.slice(0, slashIdx);
  const objectPath = clean.slice(slashIdx + 1);

  if (!isValidBucket(bucketCandidate)) return;

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    await supabase.storage.from(bucketCandidate).remove([objectPath]);
    return;
  }

  const resolved = path.resolve(PRIVATE_UPLOADS_ROOT, bucketCandidate, objectPath);
  if (
    resolved.startsWith(path.resolve(PRIVATE_UPLOADS_ROOT)) &&
    fs.existsSync(resolved)
  ) {
    fs.unlinkSync(resolved);
  }
}

export function resolveLocalBucketFile(
  bucket: PrivateBucket,
  relativePath: string
): string | null {
  const normalized = relativePath.replace(/\\/g, "/");
  if (normalized.includes("..")) return null;

  if (normalized.startsWith("seed/")) {
    const fileName = normalized.slice("seed/".length);
    if (!fileName || fileName.includes("/")) return null;
    const seedResolved = path.resolve(PRIVATE_ASSETS_ROOT, bucket, fileName);
    if (
      seedResolved.startsWith(path.resolve(PRIVATE_ASSETS_ROOT)) &&
      fs.existsSync(seedResolved)
    ) {
      return seedResolved;
    }
    return null;
  }

  const resolved = path.resolve(PRIVATE_UPLOADS_ROOT, bucket, normalized);
  if (
    resolved.startsWith(path.resolve(PRIVATE_UPLOADS_ROOT)) &&
    fs.existsSync(resolved)
  ) {
    return resolved;
  }
  return null;
}
