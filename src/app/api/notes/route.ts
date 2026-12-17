import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createPersonalNote, listPersonalNotes } from "@/lib/repository";
import type { NoteCategory } from "@/types/journal";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const notes = await listPersonalNotes(user.coupleId);
  return NextResponse.json({ notes });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      category?: NoteCategory;
      title?: string;
      content?: string;
      isCompleted?: boolean;
    };

    if (!body.category || !body.title?.trim() || !body.content?.trim()) {
      return NextResponse.json(
        { error: "Category, title, and note message are required." },
        { status: 400 }
      );
    }

    const note = await createPersonalNote(user.coupleId, user.id, {
      category: body.category,
      title: body.title,
      content: body.content,
      isCompleted: Boolean(body.isCompleted),
      authorName: user.displayName,
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save note" },
      { status: 400 }
    );
  }
}
