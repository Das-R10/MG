import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import {
  createRecipeBucketItem,
  listRecipeBucketList,
} from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const items = await listRecipeBucketList(user.coupleId);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
    };
    if (!body.title?.trim()) {
      return NextResponse.json(
        { error: "Dish title is required." },
        { status: 400 }
      );
    }
    const item = await createRecipeBucketItem(user.coupleId, user.id, {
      title: body.title,
      description: body.description || "",
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save bucket item" },
      { status: 400 }
    );
  }
}
