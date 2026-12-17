import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getCoupleSpace, getRecipeById } from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { RecipeDetailView } from "@/components/kitchen/RecipeDetailView";

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const [space, recipe] = await Promise.all([
    getCoupleSpace(user.coupleId),
    getRecipeById(user.coupleId, id),
  ]);

  if (!recipe) {
    notFound();
  }

  return (
    <JournalShell user={user} spaceTitle={space?.title || "Our Little World"}>
      <RecipeDetailView user={user} initialRecipe={recipe} />
    </JournalShell>
  );
}
