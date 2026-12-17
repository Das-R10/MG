"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Edit3, MailOpen, RotateCcw, Save, Sparkles } from "lucide-react";
import { isChristmasLetterVisible } from "@/lib/christmas";

const SNOWFLAKES = [
  { left: "6%", delay: 0, duration: 9, size: 6 },
  { left: "16%", delay: 1.5, duration: 11, size: 5 },
  { left: "27%", delay: 0.7, duration: 10, size: 7 },
  { left: "39%", delay: 2.2, duration: 12, size: 5 },
  { left: "51%", delay: 0.4, duration: 9.5, size: 6 },
  { left: "63%", delay: 1.9, duration: 11.5, size: 5 },
  { left: "74%", delay: 1.1, duration: 10.5, size: 7 },
  { left: "86%", delay: 2.6, duration: 12, size: 6 },
  { left: "93%", delay: 0.9, duration: 9.8, size: 5 },
];

const FAIRY_BULBS = [
  { cx: 40, cy: 20, color: "#D9B978" },
  { cx: 110, cy: 27, color: "#F5E7C4" },
  { cx: 185, cy: 22, color: "#C5A467" },
  { cx: 260, cy: 28, color: "#F5E7C4" },
  { cx: 335, cy: 21, color: "#D9B978" },
  { cx: 410, cy: 28, color: "#C5A467" },
  { cx: 485, cy: 22, color: "#F5E7C4" },
  { cx: 560, cy: 26, color: "#D9B978" },
];

export function ChristmasLetterSection({
  initialContent,
  onSaved,
}: {
  initialContent: string;
  onSaved: (newContent: string) => void;
}) {
  const [content, setContent] = useState(initialContent);
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initialContent);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isChristmasLetterVisible()) {
    return null;
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) {
      setError("The letter cannot be empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/space", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ christmasLetterContent: draft }),
      });
      if (!res.ok) {
        setError("Could not save the Christmas letter. Please try again.");
        return;
      }
      setContent(draft);
      setEditing(false);
      onSaved(draft);
    } catch {
      setError("Network error while saving the letter.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label="Christmas Love Letter"
      className="relative overflow-hidden rounded-[2rem] border border-[#C5A467]/45 bg-gradient-to-b from-[#2F4537] via-[#385041] to-[#2B3F33] px-5 py-10 text-cream shadow-[0_24px_60px_-24px_rgba(32,48,38,0.6)] sm:px-10 sm:py-12"
    >
      {/* Subtle Falling Snow */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {SNOWFLAKES.map((flake, idx) => (
          <motion.span
            key={idx}
            initial={{ y: -20, opacity: 0 }}
            animate={{
              y: ["-10%", "110%"],
              x: [0, idx % 2 === 0 ? 12 : -12, 0],
              opacity: [0, 0.55, 0.45, 0],
            }}
            transition={{
              duration: flake.duration,
              repeat: Infinity,
              delay: flake.delay,
              ease: "linear",
            }}
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
            }}
            className="absolute top-0 rounded-full bg-[#FFFDF7]/70 blur-[0.4px]"
          />
        ))}
      </div>

      {/* Delicate Christmas Fairy Lights Garland */}
      <div className="pointer-events-none mx-auto mb-4 max-w-2xl" aria-hidden="true">
        <svg viewBox="0 0 600 42" fill="none" className="w-full">
          <path
            d="M0 14 Q75 34 150 18 T300 20 T450 18 T600 14"
            stroke="#C5A467"
            strokeWidth="1.2"
            strokeOpacity="0.6"
          />
          {FAIRY_BULBS.map((b, i) => (
            <g key={i}>
              <motion.circle
                cx={b.cx}
                cy={b.cy}
                r="7"
                fill={b.color}
                animate={{ opacity: [0.15, 0.4, 0.15] }}
                transition={{
                  duration: 2.8 + (i % 3) * 0.6,
                  repeat: Infinity,
                  delay: i * 0.25,
                }}
              />
              <circle cx={b.cx} cy={b.cy} r="3.2" fill={b.color} />
            </g>
          ))}
        </svg>
      </div>

      {/* Festive Pine & Gold Holly Header */}
      <div className="relative z-10 mx-auto max-w-2xl text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#C5A467]/50 bg-[#27392E]/70 px-3.5 py-1 text-xs font-medium tracking-wider text-[#EAD6A7]">
          <Sparkles className="h-3.5 w-3.5 text-[#D9B978]" />
          <span>Christmas Edition · Until Dec 25</span>
        </div>

        <h2 className="mt-4 font-serif-editorial text-3xl font-semibold text-[#FFFDF7] sm:text-4xl">
          A Little Christmas Letter For You
        </h2>
        <p className="mt-2 font-serif-editorial text-lg italic text-[#EAE5D8]/85 sm:text-xl">
          A little something wrapped in love, just for you.
        </p>
      </div>

      {/* Interactive Animated Christmas Envelope -> Unfolded Letter */}
      <div className="relative z-10 mx-auto mt-8 max-w-2xl">
        {!isOpen ? (
          <div className="flex justify-center py-2">
            <motion.button
              type="button"
              onClick={() => setIsOpen(true)}
              whileHover={{ y: -4, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="group relative w-full max-w-md cursor-pointer rounded-3xl border border-[#C5A467]/60 bg-[#FFFDF7] p-7 text-center text-charcoal shadow-2xl transition"
            >
              <div className="relative mx-auto mb-5 flex h-40 w-full items-center justify-center overflow-hidden rounded-2xl border border-[#DDDCCF] bg-[#EAE5D8]/75">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-24 origin-top border-b border-[#C5A467]/40 bg-[#F8F6EF] transition duration-300 group-hover:scale-y-95"
                  style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
                />
                {/* Muted Gold Wax Seal */}
                <div className="relative z-10 mt-6 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#EAD6A7] bg-[#B69150] text-[#FFFDF7] shadow-md transition group-hover:scale-105">
                  <MailOpen className="h-5 w-5" />
                </div>
              </div>

              <p className="font-hand text-2xl text-[#405747]">
                Unwrap your Christmas letter
              </p>
              <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.2em] text-[#858B68]">
                Click envelope to open
              </p>
            </motion.button>
          </div>
        ) : (
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 20, scaleY: 0.9 }}
              animate={{ opacity: 1, y: 0, scaleY: 1 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              style={{ transformOrigin: "top center" }}
              className="relative rounded-3xl border border-[#C5A467]/60 bg-[#FFFDF7] p-6 text-charcoal shadow-2xl sm:p-9"
            >
              {/* Subtle festive corner pine sprig */}
              <svg
                viewBox="0 0 80 80"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-4 h-14 w-14 opacity-35"
              >
                <path
                  d="M68 12C50 24 34 40 20 62"
                  stroke="#405747"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
                <path
                  d="M46 30C35 28 28 21 31 12C39 14 45 21 46 30Z"
                  fill="#9BAF96"
                  fillOpacity="0.45"
                  stroke="#405747"
                  strokeWidth="1"
                />
                <path
                  d="M36 44C47 45 54 52 50 61C42 59 37 52 36 44Z"
                  fill="#C5A467"
                  fillOpacity="0.35"
                  stroke="#858B68"
                  strokeWidth="1"
                />
                <circle cx="52" cy="22" r="2.5" fill="#B69150" />
                <circle cx="57" cy="26" r="2.2" fill="#B69150" />
              </svg>

              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDCCF] pb-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setIsOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDDCCF] bg-[#F8F6EF] px-3 py-1 text-xs font-medium text-charcoal/80 hover:bg-[#EAE5D8]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Fold envelope</span>
                </button>

                {!editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(content);
                      setError(null);
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A467]/60 bg-[#F8F6EF] px-3 py-1 text-xs font-medium text-[#405747] hover:bg-[#EAE5D8]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Christmas Letter</span>
                  </button>
                )}
              </div>

              {editing ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <textarea
                    rows={11}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="w-full rounded-2xl border border-[#DDDCCF] bg-[#F8F6EF]/70 px-4 py-3 font-hand text-xl leading-relaxed text-charcoal outline-none focus:border-[#405747]"
                  />
                  {error && (
                    <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                      {error}
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-full border border-[#DDDCCF] px-4 py-2 text-xs font-medium text-charcoal/75 hover:bg-[#EAE5D8]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#405747] px-5 py-2 text-xs font-medium text-[#FFFDF7] hover:bg-[#34493A] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{saving ? "Saving..." : "Save Letter"}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 font-hand text-[1.42rem] leading-[1.65] text-[#343A32] sm:text-[1.58rem]">
                  {content.split(/\n\s*\n/).map((paragraph, idx) => (
                    <p key={idx} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}
