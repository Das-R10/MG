import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createNotebookEntry, listNotebookEntries } from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const entries = await listNotebookEntries(user.coupleId);
  return NextResponse.json({ entries });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      whatHappened?: string;
      howItFelt?: string;
      wishDifferently?: string;
      entryDate?: string | null;
    };

    if (!body.title?.trim() || !body.whatHappened?.trim()) {
      return NextResponse.json(
        { error: "Please add a title and what happened." },
        { status: 400 }
      );
    }

    const entry = await createNotebookEntry(user.coupleId, user, {
      title: body.title,
      whatHappened: body.whatHappened,
      howItFelt: body.howItFelt || "",
      wishDifferently: body.wishDifferently || "",
      entryDate: body.entryDate || null,
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save entry" },
      { status: 400 }
    );
  }
}
