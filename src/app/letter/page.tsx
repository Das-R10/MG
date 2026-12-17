import { requirePageUser } from "@/lib/auth";
import { getCoupleSpace, listMemories } from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { LetterWorkspace } from "@/components/letter/LetterWorkspace";

export default async function LetterPage() {
  const user = await requirePageUser();
  const [space, memories] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listMemories(user.coupleId),
  ]);

  if (!space) return null;

  const heroPhotoUrl =
    memories.find((m) => m.featuredSlot === "hero")?.photos[0]?.url ||
    "/api/media/couple-memories/seed/1000353924.jpg";

  return (
    <JournalShell user={user} spaceTitle={space.title}>
      <LetterWorkspace initialSpace={space} heroPhotoUrl={heroPhotoUrl} />
    </JournalShell>
  );
}
