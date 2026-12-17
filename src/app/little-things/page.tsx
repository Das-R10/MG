import { requirePageUser } from "@/lib/auth";
import { getCoupleSpace, listPersonalNotes } from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { LittleThingsWorkspace } from "@/components/notes/LittleThingsWorkspace";

export default async function LittleThingsPage() {
  const user = await requirePageUser();
  const [space, notes] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listPersonalNotes(user.coupleId),
  ]);

  return (
    <JournalShell user={user} spaceTitle={space?.title || "Our Little World"}>
      <LittleThingsWorkspace initialNotes={notes} />
    </JournalShell>
  );
}
