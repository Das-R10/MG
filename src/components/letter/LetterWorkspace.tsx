"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Edit3, MailOpen, RotateCcw, Save } from "lucide-react";
import type { CoupleSpace } from "@/types/journal";
import { BotanicalSprig } from "@/components/ui/BotanicalAccent";
import { CelebrationToast } from "@/components/ui/CelebrationToast";

export function LetterWorkspace({
  initialSpace,
  heroPhotoUrl = "/api/media/couple-memories/seed/1000353924.jpg",
}: {
  initialSpace: CoupleSpace;
  heroPhotoUrl?: string;
}) {
  const [space, setSpace] = useState(initialSpace);
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(initialSpace.letterTitle);
  const [draftContent, setDraftContent] = useState(initialSpace.letterContent);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  async function saveLetter(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/space", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          letterTitle: draftTitle.trim() || "A Letter For You",
          letterContent: draftContent,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { space: CoupleSpace };
        setSpace(data.space);
        setEditing(false);
        setToast("Letter saved");
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
          Quietly Written
        </p>
        <h1 className="mt-1 font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
          {space.letterTitle}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-charcoal/70">
          {isOpen
            ? "Take your time reading. There is no rush."
            : "Tap the sealed envelope below whenever you are ready to open it."}
        </p>
      </div>

      {/* Closed Interactive Envelope */}
      {!isOpen && (
        <div className="flex flex-col items-center justify-center py-8 sm:py-12">
          <motion.button
            type="button"
            onClick={() => setIsOpen(true)}
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="group relative w-full max-w-md cursor-pointer rounded-3xl border border-border-soft bg-cream p-8 text-center shadow-[0_24px_50px_-20px_rgba(52,58,50,0.22)] transition"
          >
            {/* Decorative Envelope Flap */}
            <div className="relative mx-auto mb-6 flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-border-soft bg-beige/65">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-24 origin-top border-b border-border-soft bg-ivory/90 shadow-xs transition duration-300 group-hover:scale-y-95"
                style={{
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                }}
              />
              <div className="relative z-10 mt-6 flex h-12 w-12 items-center justify-center rounded-full border border-forest/30 bg-forest text-cream shadow-md transition group-hover:scale-105">
                <MailOpen className="h-5 w-5" />
              </div>
            </div>

            <p className="font-hand text-2xl text-forest">For you, always</p>
            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-olive">
              Click to open envelope
            </p>
          </motion.button>
        </div>
      )}

      {/* Unfolded Paper Letter + Subtle Side Photograph (Photo 5) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scaleY: 0.92 }}
            animate={{ opacity: 1, y: 0, scaleY: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            style={{ transformOrigin: "top center" }}
            className="grid items-start gap-8 lg:grid-cols-12"
          >
            {/* Unfolded Paper Letter */}
            <div className="journal-card relative rounded-[2rem] bg-cream p-6 sm:p-10 lg:col-span-7">
              <BotanicalSprig
                variant="sage"
                className="pointer-events-none absolute right-5 top-4 w-12 opacity-25"
              />

              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-border-soft pb-4">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-ivory px-3 py-1 text-xs font-medium text-charcoal/75 hover:bg-beige"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Fold back</span>
                </button>

                {!editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftTitle(space.letterTitle);
                      setDraftContent(space.letterContent);
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-ivory px-3 py-1 text-xs font-medium text-forest hover:border-sage"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Letter</span>
                  </button>
                )}
              </div>

              {editing ? (
                <form onSubmit={saveLetter} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                      Letter Heading
                    </label>
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2 text-sm outline-none focus:border-forest"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                      Letter Message
                    </label>
                    <textarea
                      rows={11}
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-3 text-sm leading-relaxed outline-none focus:border-forest"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-full border border-border-soft px-4 py-2 text-xs font-medium text-charcoal/75 hover:bg-beige"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{saving ? "Saving..." : "Save Letter"}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.45 }}
                  className="space-y-5 font-serif-editorial text-lg leading-[1.85] text-charcoal sm:text-[1.22rem]"
                >
                  {space.letterContent
                    .split(/\n\s*\n/)
                    .map((paragraph, idx) => (
                      <p key={idx} className="whitespace-pre-line">
                        {paragraph}
                      </p>
                    ))}
                </motion.div>
              )}
            </div>

            {/* Subtle Side Keepsake Photograph (Photograph 5) */}
            <motion.aside
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25, duration: 0.5 }}
              className="mx-auto w-full max-w-sm lg:sticky lg:top-24 lg:col-span-5"
            >
              <figure className="polaroid-frame rounded-2xl p-3.5 opacity-95">
                <div className="overflow-hidden rounded-xl bg-beige/40">
                  <img
                    src={heroPhotoUrl}
                    alt="Close embrace under the night sky"
                    className="aspect-[1080/1420] w-full object-cover object-center"
                  />
                </div>
                <figcaption className="pt-3 text-center font-hand text-xl text-forest">
                  &ldquo;My favourite place is next to you.&rdquo;
                </figcaption>
              </figure>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <CelebrationToast message={toast} />
    </div>
  );
}
