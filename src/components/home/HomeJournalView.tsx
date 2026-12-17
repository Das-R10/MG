"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  ChefHat,
  Clock,
  Edit3,
  MailOpen,
  MapPin,
  Shuffle,
  Sparkles,
} from "lucide-react";
import type { CoupleSpace, Memory, PersonalNote, Recipe } from "@/types/journal";
import {
  BotanicalSprig,
  FloatingBotanicalField,
} from "@/components/ui/BotanicalAccent";
import { ChristmasLetterSection } from "@/components/home/ChristmasLetterSection";
import { Modal } from "@/components/ui/Modal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import {
  calculateDaysTogether,
  formatDisplayDate,
} from "@/lib/utils";

export function HomeJournalView({
  space: initialSpace,
  memories,
  recipes,
  notes,
  showChristmasLetter = false,
}: {
  space: CoupleSpace;
  memories: Memory[];
  recipes: Recipe[];
  notes: PersonalNote[];
  showChristmasLetter?: boolean;
}) {
  const [space, setSpace] = useState(initialSpace);
  const [editOpen, setEditOpen] = useState(false);
  const [startDateInput, setStartDateInput] = useState(
    initialSpace.relationshipStartDate
  );
  const [welcomeInput, setWelcomeInput] = useState(initialSpace.welcomeMessage);
  const [savingSpace, setSavingSpace] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [storageUsage, setStorageUsage] = useState<{
    usedBytes: number;
    limitBytes: number;
    fileCount: number;
    mode: string;
  } | null>(null);

  useEffect(() => {
    if (!editOpen) return;
    fetch("/api/storage-usage")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setStorageUsage(data);
      })
      .catch(() => { });
  }, [editOpen]);

  const [noteIdx, setNoteIdx] = useState(0);

  const daysTogether = useMemo(
    () => calculateDaysTogether(space.relationshipStartDate),
    [space.relationshipStartDate]
  );

  const featuredBySlot = useMemo(() => {
    const map = new Map<string, Memory>();
    for (const m of memories) {
      if (m.featuredSlot) map.set(m.featuredSlot, m);
    }
    return map;
  }, [memories]);

  const heroPhotoUrl =
    featuredBySlot.get("hero")?.photos[0]?.url ||
    "/api/media/couple-memories/seed/1000353924.jpg";
  const cozyAccentUrl =
    featuredBySlot.get("cozy")?.photos[0]?.url ||
    "/api/media/couple-memories/seed/1000353918.jpg";

  const featuredCards = [
    {
      slot: "holi",
      fallbackImg: "/api/media/couple-memories/seed/1000353916.jpg",
      badge: "Holi Memory",
      fallbackTitle: "Colours, Sunlight & Holi Together",
      aspect: "aspect-[4/3]",
      objectPos: "object-top",
    },
    {
      slot: "cozy",
      fallbackImg: "/api/media/couple-memories/seed/1000353918.jpg",
      badge: "Cozy Everyday",
      fallbackTitle: "A Quiet Afternoon Indoors",
      aspect: "aspect-[16/10]",
      objectPos: "object-center",
    },
    {
      slot: "traditional",
      fallbackImg: "/api/media/couple-memories/seed/1000353920.jpg",
      badge: "Traditional Day",
      fallbackTitle: "Saraswati puja",
      aspect: "aspect-[3/4]",
      objectPos: "object-top",
    },
    {
      slot: "evening",
      fallbackImg: "/api/media/couple-memories/seed/1000353922.jpg",
      badge: "Evening Out",
      fallbackTitle: "Among the Evening Lights",
      aspect: "aspect-[4/3]",
      objectPos: "object-top",
    },
  ];

  const recentMemories = memories.slice(0, 3);
  const recentRecipes = recipes.slice(0, 3);
  const activeNote = notes.length > 0 ? notes[noteIdx % notes.length] : null;

  function shuffleNote() {
    if (notes.length <= 1) return;
    setNoteIdx((prev) => (prev + 1) % notes.length);
  }

  async function saveSpaceSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSpace(true);
    try {
      const res = await fetch("/api/space", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationshipStartDate: startDateInput,
          welcomeMessage: welcomeInput,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { space: CoupleSpace };
        setSpace(data.space);
        setEditOpen(false);
        setToast("Saved to Our Little World");
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      setSavingSpace(false);
    }
  }

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden rounded-[2rem] border border-border-soft bg-cream/90 px-5 py-10 shadow-sm sm:px-10 sm:py-14 lg:px-14">
        <FloatingBotanicalField />

        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-sage/50 bg-ivory px-3.5 py-1 text-xs font-medium text-forest">
              <Sparkles className="h-3.5 w-3.5 text-olive" />
              <span>Our Private Journal</span>
            </div>

            <h1 className="mt-5 font-serif-editorial text-4xl font-semibold leading-[1.08] tracking-tight text-forest sm:text-5xl lg:text-[3.5rem]">
              A little world of our own.
            </h1>

            <p className="mt-4 font-serif-editorial text-xl italic text-olive sm:text-2xl">
              All the little moments that make our story ours.
            </p>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-charcoal/80">
              {space.welcomeMessage}
            </p>

            {/* Days Together Counter */}
            <div className="mt-7 inline-flex flex-wrap items-center gap-4 rounded-2xl border border-border-soft bg-ivory/90 px-4 py-3">
              <div>
                <span className="block text-[11px] font-medium uppercase tracking-widest text-olive">
                  Days Together
                </span>
                <span className="font-serif-editorial text-3xl font-semibold text-forest">
                  {daysTogether.toLocaleString()}
                </span>
                <span className="ml-2 text-xs text-charcoal/65">
                  since {formatDisplayDate(space.relationshipStartDate)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-border-soft bg-cream px-2.5 py-1 text-xs font-medium text-charcoal/75 transition hover:border-sage hover:text-forest"
              >
                <Edit3 className="h-3 w-3" />
                <span>Edit</span>
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#featured-memories"
                className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-medium text-cream shadow-sm transition hover:bg-forest/90"
              >
                <span>Explore our little world.</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/calendar"
                className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-ivory px-5 py-3 text-sm font-medium text-forest transition hover:border-sage hover:bg-beige/60"
              >
                <CalendarDays className="h-4 w-4" />
                <span>Open Memory Calendar</span>
              </Link>
            </div>
          </motion.div>

          {/* Right Editorial Photo Composition featuring Photograph 5 */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.12, ease: "easeOut" }}
            className="relative mx-auto w-full max-w-md lg:col-span-6"
          >
            {/* Subtle warm beige backdrop mat */}
            <div
              aria-hidden="true"
              className="absolute -inset-3 -rotate-2 rounded-3xl border border-border-soft/80 bg-beige/70"
            />

            {/* Main Warm Ivory Frame with Photograph 5 */}
            <figure className="relative rounded-2xl border border-border-soft bg-ivory p-3.5 shadow-[0_22px_46px_-18px_rgba(52,58,50,0.28)] sm:p-4">
              <div className="overflow-hidden rounded-xl bg-beige/50">
                <img
                  src={heroPhotoUrl}
                  alt="Us in a close embrace under the night sky"
                  className="aspect-[1080/1420] w-full object-cover object-center"
                />
              </div>
              <figcaption className="pt-3.5 text-center font-hand text-2xl text-forest sm:text-[1.65rem]">
                &ldquo;My favourite place is next to you.&rdquo;
              </figcaption>
            </figure>

            {/* Small tucked secondary Polaroid accent (Photo 2) */}
            <motion.div
              initial={{ opacity: 0, rotate: 6, y: 12 }}
              animate={{ opacity: 1, rotate: 4, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="polaroid-frame -bottom-6 -left-6 hidden w-36 rounded-xl p-2 sm:absolute sm:block"
            >
              <img
                src={cozyAccentUrl}
                alt="Cozy indoor selfie together"
                className="aspect-[16/10] w-full rounded-lg object-cover"
              />
              <p className="mt-1.5 text-center font-hand text-sm text-charcoal/80">
                quiet days
              </p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Temporary Christmas Love Letter (Server-gated until Dec 25, 2026 Asia/Kolkata) */}
      {showChristmasLetter && (
        <ChristmasLetterSection
          initialContent={space.christmasLetterContent}
          onSaved={(updated) => {
            setSpace((prev) => ({ ...prev, christmasLetterContent: updated }));
            setToast("Christmas letter saved");
            setTimeout(() => setToast(null), 3000);
          }}
        />
      )}

      {/* Featured Memories (Photographs 1, 2, 3, 4) */}
      <section id="featured-memories" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
              From Our Album
            </p>
            <h2 className="mt-1 font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
              Featured Memories
            </h2>
          </div>
          <Link
            href="/gallery"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline"
          >
            <span>View full gallery</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featuredCards.map((card, idx) => {
            const mem = featuredBySlot.get(card.slot);
            const photo = mem?.photos[0];
            return (
              <motion.div
                key={card.slot}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                className="polaroid-frame group flex flex-col rounded-2xl p-3 transition duration-300 hover:-translate-y-1"
              >
                <div
                  className={`overflow-hidden rounded-xl bg-beige/40 ${card.aspect}`}
                >
                  <img
                    src={photo?.url || card.fallbackImg}
                    alt={mem?.title || card.fallbackTitle}
                    className={`h-full w-full object-cover ${card.objectPos} transition duration-500 group-hover:scale-[1.03]`}
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between pt-3">
                  <div>
                    <span className="inline-block rounded-full bg-beige px-2.5 py-0.5 text-[11px] font-medium text-forest">
                      {card.badge}
                    </span>
                    <h3 className="mt-2 font-serif-editorial text-xl font-semibold text-forest">
                      {mem?.title || card.fallbackTitle}
                    </h3>
                    {photo?.caption && (
                      <p className="mt-1 font-hand text-lg leading-snug text-charcoal/80">
                        {photo.caption}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-border-soft/70 pt-2.5 text-xs text-charcoal/60">
                    <span>
                      {mem
                        ? mem.isPlaceholderDate
                          ? "Date editable in Calendar"
                          : formatDisplayDate(mem.memoryDate)
                        : "Saved moment"}
                    </span>
                    <Link
                      href="/calendar"
                      className="font-medium text-forest hover:underline"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Recently Added Memories & Random Personal Note */}
      <section className="grid gap-8 lg:grid-cols-12">
        {/* Recently Added Memories */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
              Recently Added Memories
            </h2>
            <Link
              href="/memories"
              className="text-sm font-medium text-forest hover:underline"
            >
              See all
            </Link>
          </div>
          <div className="space-y-3.5">
            {recentMemories.map((m) => (
              <Link
                key={m.id}
                href="/memories"
                className="journal-card flex items-center gap-4 rounded-2xl p-3.5 transition hover:border-sage"
              >
                {m.photos[0] && (
                  <img
                    src={m.photos[0].url}
                    alt={m.title}
                    className="h-20 w-20 shrink-0 rounded-xl object-cover object-top"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-olive">
                    <span>
                      {m.isPlaceholderDate
                        ? `${formatDisplayDate(m.memoryDate)} (editable)`
                        : formatDisplayDate(m.memoryDate)}
                    </span>
                    {m.location && (
                      <span className="inline-flex items-center gap-1">
                        · <MapPin className="h-3 w-3" /> {m.location}
                      </span>
                    )}
                  </div>
                  <h3 className="truncate font-serif-editorial text-xl font-semibold text-forest">
                    {m.title}
                  </h3>
                  <p className="line-clamp-1 text-sm text-charcoal/70">
                    {m.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Random Personal Note */}
        <div className="flex flex-col justify-between lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
              A Little Note
            </h2>
            <button
              type="button"
              onClick={shuffleNote}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3 py-1 text-xs font-medium text-forest transition hover:border-sage hover:bg-beige/60"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Another note</span>
            </button>
          </div>

          <div className="journal-card relative mt-4 flex flex-1 flex-col justify-between rounded-3xl bg-cream p-6 sm:p-7">
            <BotanicalSprig
              variant="olive"
              className="pointer-events-none absolute right-4 top-3 w-12 opacity-30"
            />
            {activeNote ? (
              <>
                <div>
                  <span className="inline-block rounded-full bg-sage/25 px-3 py-1 text-xs font-medium text-forest">
                    Kept in Little Things
                  </span>
                  <h3 className="mt-4 font-serif-editorial text-2xl font-semibold text-forest">
                    {activeNote.title}
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-charcoal/85">
                    &ldquo;{activeNote.content}&rdquo;
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-border-soft pt-3 text-xs text-charcoal/65">
                  <span className="font-hand text-lg text-olive">
                    — {activeNote.authorName || "With love"}
                  </span>
                  <Link
                    href="/little-things"
                    className="font-medium text-forest hover:underline"
                  >
                    Open Little Things
                  </Link>
                </div>
              </>
            ) : (
              <p className="text-sm text-charcoal/70">
                Add your first personal note in Little Things.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Recently Added Recipes */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
              Our Little Kitchen
            </p>
            <h2 className="mt-1 font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
              Recently Added Recipes
            </h2>
          </div>
          <Link
            href="/kitchen"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline"
          >
            <span>Open recipe book</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recentRecipes.map((r) => (
            <Link
              key={r.id}
              href={`/kitchen/${r.id}`}
              className="journal-card group flex items-center gap-4 rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-sage"
            >
              {r.coverPhotoUrl && (
                <img
                  src={r.coverPhotoUrl}
                  alt={r.name}
                  className="h-24 w-20 shrink-0 rounded-xl border border-border-soft bg-beige/40 object-contain"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded-full bg-beige px-2.5 py-0.5 text-[11px] font-medium text-forest">
                    {r.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-charcoal/60">
                    <Clock className="h-3 w-3" />
                    {r.prepTimeMinutes + r.cookTimeMinutes}m
                  </span>
                </div>
                <h3 className="mt-2 truncate font-serif-editorial text-xl font-semibold text-forest group-hover:underline">
                  {r.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-charcoal/70">
                  {r.description || r.personalNotes || `${r.servings} servings`}
                </p>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-olive">
                  <ChefHat className="h-3 w-3" />
                  <span>{r.difficulty} · {r.cuisine}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Editorial Closing Message */}
      <section className="rounded-[2rem] border border-border-soft bg-beige/45 px-6 py-10 text-center sm:px-10 sm:py-12">
        <BotanicalSprig variant="wreath" className="mx-auto mb-3 w-28" />
        <h2 className="font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
          Every ordinary day is worth keeping.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-charcoal/75 sm:text-base">
          Thank you for building this life and these memories with me — one
          cup of chai, one shared meal, and one quiet evening at a time.
        </p>
        <div className="mt-6">
          <Link
            href="/letter"
            className="inline-flex items-center gap-2 rounded-full border border-forest/30 bg-cream px-5 py-2.5 text-sm font-medium text-forest transition hover:bg-forest hover:text-cream"
          >
            <MailOpen className="h-4 w-4" />
            <span>Read A Letter For You</span>
          </Link>
        </div>
      </section>

      {/* Edit Relationship Start Date & Welcome Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Our Journal Details"
        subtitle="Update our relationship start date or homepage welcome note."
        maxWidth="max-w-lg"
      >
        <form onSubmit={saveSpaceSettings} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Relationship Start Date
            </label>
            <input
              type="date"
              required
              value={startDateInput}
              onChange={(e) => setStartDateInput(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/70 px-4 py-2.5 text-sm text-charcoal outline-none focus:border-forest"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Welcome Message
            </label>
            <textarea
              rows={3}
              required
              value={welcomeInput}
              onChange={(e) => setWelcomeInput(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/70 px-4 py-2.5 text-sm text-charcoal outline-none focus:border-forest"
            />
          </div>

          {storageUsage && (
            <div className="rounded-2xl border border-border-soft bg-ivory/80 p-3.5 text-xs">
              <div className="flex items-center justify-between font-medium text-forest">
                <span>Private Storage Usage ({storageUsage.mode})</span>
                <span>
                  {(storageUsage.usedBytes / (1024 * 1024)).toFixed(2)} MB /{" "}
                  {Math.round(storageUsage.limitBytes / (1024 * 1024))} MB
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-beige">
                <div
                  className="h-full bg-forest transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        1,
                        (storageUsage.usedBytes / storageUsage.limitBytes) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-charcoal/65">
                {storageUsage.fileCount} private files stored · Free-tier 1 GB quota
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSpace}
              className="rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              {savingSpace ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>

      <CelebrationToast message={toast} />
    </div>
  );
}
