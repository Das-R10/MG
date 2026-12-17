import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createGalleryPhoto, listGalleryPhotos } from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const photos = await listGalleryPhotos(user.coupleId);
  return NextResponse.json({ photos });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      photos?: {
        storagePath: string;
        caption?: string;
        takenDate?: string | null;
        category?: string;
        width?: number | null;
        height?: number | null;
        memoryId?: string | null;
      }[];
    };

    const items = Array.isArray(body.photos) ? body.photos : [];
    if (items.length === 0) {
      return NextResponse.json(
        { error: "At least one photo is required." },
        { status: 400 }
      );
    }

    const created = [];
    for (const p of items) {
      if (!p.storagePath) continue;
      created.push(
        await createGalleryPhoto(user.coupleId, user.id, {
          storagePath: p.storagePath,
          caption: p.caption || "",
          takenDate: p.takenDate || null,
          category: p.category || "Everyday",
          width: p.width ?? null,
          height: p.height ?? null,
          memoryId: p.memoryId ?? null,
        })
      );
    }

    return NextResponse.json({ photos: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save photo" },
      { status: 400 }
    );
  }
}
