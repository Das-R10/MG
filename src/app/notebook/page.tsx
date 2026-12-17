import { requirePageUser } from "@/lib/auth";
import { getCoupleSpace, listNotebookEntries } from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { NotebookWorkspace } from "@/components/notebook/NotebookWorkspace";

export default async function NotebookPage() {
  const user = await requirePageUser();
  const [space, entries] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listNotebookEntries(user.coupleId),
  ]);

  return (
    <JournalShell user={user} spaceTitle={space?.title || "Our Little World"}>
      <NotebookWorkspace user={user} initialEntries={entries} />
    </JournalShell>
  );
}
