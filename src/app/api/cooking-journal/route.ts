import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import {
  createCookingJournalEntry,
  listCookingJournal,
} from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const entries = await listCookingJournal(user.coupleId);
  return NextResponse.json({ entries });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      recipeId?: string | null;
      recipeTitle?: string;
      cookedDate?: string;
      cookedBy?: string;
      photoPath?: string | null;
      rating?: number | null;
      notes?: string;
    };

    if (!body.cookedDate || (!body.recipeId && !body.recipeTitle?.trim())) {
      return NextResponse.json(
        { error: "Date and dish title are required." },
        { status: 400 }
      );
    }

    const entry = await createCookingJournalEntry(user.coupleId, user.id, {
      recipeId: body.recipeId || null,
      recipeTitle: body.recipeTitle?.trim() || "",
      cookedDate: body.cookedDate,
      cookedBy: body.cookedBy?.trim() || user.displayName,
      photoPath: body.photoPath || null,
      rating:
        body.rating !== undefined && body.rating !== null
          ? Number(body.rating)
          : null,
      notes: body.notes || "",
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save journal entry" },
      { status: 400 }
    );
  }
}
