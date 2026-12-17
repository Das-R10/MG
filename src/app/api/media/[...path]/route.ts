import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { isSupabaseConfigured, requireApiUser } from "@/lib/auth";
import { isValidBucket, resolveLocalBucketFile } from "@/lib/storage";

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await context.params;
  if (!segments || segments.length < 3) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [bucketRaw, ...rest] = segments;
  if (!isValidBucket(bucketRaw)) {
    return NextResponse.json({ error: "Invalid bucket" }, { status: 404 });
  }

  const objectPath = rest.join("/");
  if (objectPath.includes("..")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const isSeed = rest[0] === "seed";
  if (!isSeed && rest[0] !== user.coupleId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (isSupabaseConfigured()) {
    const { cookies } = await import("next/headers");
    const { createSupabaseServerClient } = await import("@/lib/supabase-auth");
    const supabase = createSupabaseServerClient(await cookies());
    // Authenticated SSR client enforces Storage RLS directly at Supabase Storage
    const { data, error } = await supabase.storage
      .from(bucketRaw)
      .download(objectPath);
    if (error || !data) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }
    const buf = Buffer.from(await data.arrayBuffer());
    const ext = path.extname(objectPath).toLowerCase();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": EXT_TO_MIME[ext] || "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  }

  const resolved = resolveLocalBucketFile(bucketRaw, objectPath);
  if (!resolved) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(resolved);
  const ext = path.extname(resolved).toLowerCase();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": EXT_TO_MIME[ext] || "application/octet-stream",
      "Cache-Control": "private, max-age=3600",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}
