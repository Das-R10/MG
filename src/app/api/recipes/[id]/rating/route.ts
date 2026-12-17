import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { upsertRecipeRating } from "@/lib/repository";

export async function POST(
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
      rating?: number;
      review?: string;
    };
    const rating = Number(body.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Rating must be between 1 and 5." },
        { status: 400 }
      );
    }

    const updated = await upsertRecipeRating(
      user.coupleId,
      id,
      user,
      rating,
      body.review || ""
    );
    if (!updated) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }
    return NextResponse.json({ recipe: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save rating" },
      { status: 400 }
    );
  }
}
