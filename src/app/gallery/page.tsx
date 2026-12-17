import { requirePageUser } from "@/lib/auth";
import { getCoupleSpace, listGalleryPhotos } from "@/lib/repository";
import { JournalShell } from "@/components/layout/JournalShell";
import { GalleryWorkspace } from "@/components/gallery/GalleryWorkspace";

export default async function GalleryPage() {
  const user = await requirePageUser();
  const [space, photos] = await Promise.all([
    getCoupleSpace(user.coupleId),
    listGalleryPhotos(user.coupleId),
  ]);

  return (
    <JournalShell user={user} spaceTitle={space?.title || "Our Little World"}>
      <GalleryWorkspace initialPhotos={photos} />
    </JournalShell>
  );
}
