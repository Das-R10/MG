import { requirePageUser } from "@/lib/auth";
import { getCoupleSpace, listMemories } from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { MemoryWorkspace } from "@/components/memories/MemoryWorkspace";

export default async function MemoriesPage() {
  const user = await requirePageUser();
  const [space, memories] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listMemories(user.coupleId),
  ]);

  return (
    <JournalShell user={user} spaceTitle={space?.title || "Our Little World"}>
      <MemoryWorkspace initialMemories={memories} defaultMode="timeline" />
    </JournalShell>
  );
}
