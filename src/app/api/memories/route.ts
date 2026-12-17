import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createMemory, listMemories, type MemoryPhotoInput } from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const memories = await listMemories(user.coupleId);
  return NextResponse.json({ memories });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      memoryDate?: string;
      isPlaceholderDate?: boolean;
      location?: string;
      description?: string;
      tags?: string[];
      isFavorite?: boolean;
      photos?: MemoryPhotoInput[];
    };

    if (!body.title?.trim() || !body.memoryDate) {
      return NextResponse.json(
        { error: "Title and date are required." },
        { status: 400 }
      );
    }

    const memory = await createMemory(user.coupleId, user.id, {
      title: body.title,
      memoryDate: body.memoryDate,
      isPlaceholderDate: Boolean(body.isPlaceholderDate),
      location: body.location || "",
      description: body.description || "",
      tags: Array.isArray(body.tags) ? body.tags : [],
      isFavorite: Boolean(body.isFavorite),
      photos: Array.isArray(body.photos) ? body.photos : [],
    });

    return NextResponse.json({ memory }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save memory" },
      { status: 400 }
    );
  }
}
