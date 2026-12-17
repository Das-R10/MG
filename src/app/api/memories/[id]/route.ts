import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import {
  deleteMemory,
  getMemoryById,
  updateMemory,
  type MemoryPhotoInput,
} from "@/lib/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const memory = await getMemoryById(user.coupleId, id);
  if (!memory) {
    return NextResponse.json({ error: "Memory not found" }, { status: 404 });
  }
  return NextResponse.json({ memory });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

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

    const updated = await updateMemory(user.coupleId, id, user.id, body);
    if (!updated) {
      return NextResponse.json({ error: "Memory not found" }, { status: 404 });
    }
    return NextResponse.json({ memory: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update memory" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const ok = await deleteMemory(user.coupleId, id);
  if (!ok) {
    return NextResponse.json({ error: "Memory not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
