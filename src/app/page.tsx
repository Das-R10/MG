import { requirePageUser } from "@/lib/auth";
import { isChristmasLetterVisible } from "@/lib/christmas";
import {
  getCoupleSpace,
  listMemories,
  listPersonalNotes,
  listRecipes,
} from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { HomeJournalView } from "@/components/home/HomeJournalView";

export default async function HomePage() {
  const user = await requirePageUser();
  const showChristmasLetter = isChristmasLetterVisible();

  const [space, memories, recipes, notes] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listMemories(user.coupleId),
    listRecipes(user.coupleId),
    listPersonalNotes(user.coupleId),
  ]);

  if (!space) {
    return null;
  }

  return (
    <JournalShell user={user} spaceTitle={space.title}>
      <HomeJournalView
        space={space}
        memories={memories}
        recipes={recipes}
        notes={notes}
        showChristmasLetter={showChristmasLetter}
      />
    </JournalShell>
  );
}
