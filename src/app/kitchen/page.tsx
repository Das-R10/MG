import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import {
  getCoupleSpace,
  listCookingJournal,
  listRecipeBucketList,
  listRecipes,
} from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { RecipeWorkspace } from "@/components/kitchen/RecipeWorkspace";

export default async function KitchenPage({
  searchParams,
}: {
  searchParams: Promise<{ recipe?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  if (params.recipe) {
    redirect(`/kitchen/${params.recipe}`);
  }

  const [space, recipes, journal, bucketList] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listRecipes(user.coupleId),
    listCookingJournal(user.coupleId),
    listRecipeBucketList(user.coupleId),
  ]);

  return (
    <JournalShell user={user} spaceTitle={space?.title || "Our Little World"}>
      <RecipeWorkspace
        user={user}
        initialRecipes={recipes}
        initialJournal={journal}
        initialBucketList={bucketList}
      />
    </JournalShell>
  );
}
