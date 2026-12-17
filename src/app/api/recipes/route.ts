import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { createRecipe, listRecipes, type RecipeInput } from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const recipes = await listRecipes(user.coupleId);
  return NextResponse.json({ recipes });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as Partial<RecipeInput>;
    if (!body.name?.trim()) {
      return NextResponse.json(
        { error: "Recipe name is required." },
        { status: 400 }
      );
    }

    const recipe = await createRecipe(user.coupleId, user.id, {
      name: body.name,
      description: body.description || "",
      coverPhotoPath: body.coverPhotoPath ?? null,
      images: Array.isArray(body.images) ? body.images : [],
      prepTimeMinutes: Number(body.prepTimeMinutes ?? 15),
      cookTimeMinutes: Number(body.cookTimeMinutes ?? 20),
      servings: Number(body.servings ?? 2),
      difficulty: body.difficulty || "Easy",
      category: body.category || "Bengali Specialities",
      tags: Array.isArray(body.tags) ? body.tags : [],
      cuisine: body.cuisine || "Home-cooked",
      personalNotes: body.personalNotes || "",
      cookedDate: body.cookedDate || null,
      cookedBy: body.cookedBy || user.displayName,
      isPastCollection: Boolean(body.isPastCollection),
      cookAgain: Boolean(body.cookAgain),
      isFavorite: Boolean(body.isFavorite),
      ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
      steps: Array.isArray(body.steps) ? body.steps : [],
    });

    return NextResponse.json({ recipe }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save recipe" },
      { status: 400 }
    );
  }
}
