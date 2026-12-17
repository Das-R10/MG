import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { deleteNotebookEntry, updateNotebookEntry } from "@/lib/repository";
import type { NotebookEntryStatus } from "@/types/journal";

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
      whatHappened?: string;
      howItFelt?: string;
      wishDifferently?: string;
      entryDate?: string | null;
      status?: NotebookEntryStatus;
      isAcknowledged?: boolean;
      partnerResponse?: string;
    };

    const updated = await updateNotebookEntry(user.coupleId, id, user, body);
    if (!updated) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }
    return NextResponse.json({ entry: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update entry" },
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
  const ok = await deleteNotebookEntry(user.coupleId, id);
  if (!ok) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
