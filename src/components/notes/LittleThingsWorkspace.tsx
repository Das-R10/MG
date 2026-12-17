"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  Edit3,
  Feather,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { NoteCategory, PersonalNote } from "@/types/journal";
import { NOTE_CATEGORIES } from "@/lib/constants";
import { BotanicalSprig } from "@/components/ui/BotanicalAccent";
import { Modal } from "@/components/ui/Modal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import { cn } from "@/lib/utils";

export function LittleThingsWorkspace({
  initialNotes,
}: {
  initialNotes: PersonalNote[];
}) {
  const [notes, setNotes] = useState<PersonalNote[]>(initialNotes);
  const [activeCategory, setActiveCategory] = useState<NoteCategory | "all">(
    "all"
  );
  const [flippedIds, setFlippedIds] = useState<Set<string>>(new Set());
  const [surpriseNote, setSurpriseNote] = useState<PersonalNote | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<PersonalNote | null>(null);
  const [category, setCategory] = useState<NoteCategory>("reasons_love");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  const filteredNotes = useMemo(() => {
    if (activeCategory === "all") return notes;
    return notes.filter((n) => n.category === activeCategory);
  }, [notes, activeCategory]);

  function toggleFlip(id: string) {
    setFlippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function revealSurprise() {
    if (notes.length === 0) return;
    const pool =
      notes.length > 1 && surpriseNote
        ? notes.filter((n) => n.id !== surpriseNote.id)
        : notes;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setSurpriseNote(pick);
  }

  function openCreate() {
    setEditingNote(null);
    setCategory(activeCategory === "all" ? "reasons_love" : activeCategory);
    setTitle("");
    setContent("");
    setEditorOpen(true);
  }

  function openEdit(note: PersonalNote) {
    setEditingNote(note);
    setCategory(note.category);
    setTitle(note.title);
    setContent(note.content);
    setEditorOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(
        editingNote ? `/api/notes/${editingNote.id}` : "/api/notes",
        {
          method: editingNote ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category,
            title: title.trim(),
            content: content.trim(),
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { note: PersonalNote };
        if (editingNote) {
          setNotes((prev) =>
            prev.map((n) => (n.id === data.note.id ? data.note : n))
          );
          showToast("Note updated");
        } else {
          setNotes((prev) => [data.note, ...prev]);
          showToast("Note tucked away");
        }
        setEditorOpen(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleCompleted(note: PersonalNote) {
    const res = await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCompleted: !note.isCompleted }),
    });
    if (res.ok) {
      const data = (await res.json()) as { note: PersonalNote };
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? data.note : n))
      );
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      showToast("Note removed");
    }
  }

  const categoryMeta = new Map(NOTE_CATEGORIES.map((c) => [c.id, c]));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
            Personal Notes & Dreams
          </p>
          <h1 className="mt-1 font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
            Little Things
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-charcoal/70">
            Reasons, quiet reminders, date ideas, places to wander, and our
            shared bucket list. Tap any card to flip it open.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={revealSurprise}
            disabled={notes.length === 0}
            className="inline-flex items-center gap-2 rounded-full border border-sage bg-cream px-4 py-2 text-xs font-medium text-forest shadow-xs transition hover:bg-sage/20 disabled:opacity-50 sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-olive" />
            <span>Surprise Note</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2 text-xs font-medium text-cream shadow-sm transition hover:bg-forest/90 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
            activeCategory === "all"
              ? "border-forest bg-forest text-cream"
              : "border-border-soft bg-cream text-charcoal/75 hover:border-sage"
          )}
        >
          All ({notes.length})
        </button>
        {NOTE_CATEGORIES.map((cat) => {
          const count = notes.filter((n) => n.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                activeCategory === cat.id
                  ? "border-forest bg-forest text-cream"
                  : "border-border-soft bg-cream text-charcoal/75 hover:border-sage"
              )}
            >
              {cat.shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Animated Flip Cards Grid */}
      {filteredNotes.length === 0 ? (
        <div className="journal-card rounded-3xl p-12 text-center">
          <p className="font-serif-editorial text-2xl text-forest">
            Nothing written here yet
          </p>
          <p className="mt-2 text-sm text-charcoal/70">
            Add a little note, reminder, or future plan for the two of us.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => {
            const meta = categoryMeta.get(note.category);
            const flipped = flippedIds.has(note.id);

            return (
              <div
                key={note.id}
                className="relative h-64"
                style={{ perspective: "1000px" }}
              >
                <motion.div
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                  style={{ transformStyle: "preserve-3d" }}
                  className="relative h-full w-full"
                >
                  {/* Front of Card */}
                  <div
                    onClick={() => toggleFlip(note.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleFlip(note.id);
                      }
                    }}
                    style={{ backfaceVisibility: "hidden" }}
                    className="journal-card absolute inset-0 flex cursor-pointer flex-col justify-between rounded-3xl p-6 transition hover:border-sage"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-beige/80 px-3 py-1 text-[11px] font-medium text-forest">
                        {meta?.shortLabel || note.category}
                      </span>
                      {meta?.hasChecklist && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCompleted(note);
                          }}
                          aria-label="Toggle completed"
                          className="inline-flex items-center gap-1 rounded-full bg-ivory px-2.5 py-1 text-[11px] font-medium text-forest"
                        >
                          {note.isCompleted ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-forest" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-charcoal/45" />
                          )}
                          <span>{note.isCompleted ? "Done" : "To do"}</span>
                        </button>
                      )}
                    </div>

                    <div className="my-auto text-center">
                      <Feather className="mx-auto mb-2 h-5 w-5 text-olive/70" />
                      <h2
                        className={cn(
                          "font-serif-editorial text-2xl font-semibold text-forest",
                          note.isCompleted && "line-through opacity-60"
                        )}
                      >
                        {note.title}
                      </h2>
                    </div>

                    <div className="flex items-center justify-between text-xs text-charcoal/55">
                      <span>Tap to reveal</span>
                      <RotateCw className="h-3.5 w-3.5" />
                    </div>
                  </div>

                  {/* Back of Card */}
                  <div
                    onClick={() => toggleFlip(note.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleFlip(note.id);
                      }
                    }}
                    style={{
                      backfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                    className="journal-card absolute inset-0 flex cursor-pointer flex-col justify-between rounded-3xl border-sage/60 bg-ivory p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-hand text-lg text-olive">
                        {note.authorName ? `From ${note.authorName}` : "For us"}
                      </span>
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openEdit(note)}
                          aria-label="Edit note"
                          className="rounded-full p-1.5 text-charcoal/65 hover:bg-beige hover:text-forest"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(note.id)}
                          aria-label="Delete note"
                          className="rounded-full p-1.5 text-charcoal/65 hover:bg-rose-50 hover:text-rose-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="overflow-y-auto text-sm leading-relaxed text-charcoal/90">
                      {note.content}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-charcoal/55">
                      <span>Tap to flip back</span>
                      <RotateCw className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </motion.div>
              </div>
            );
          })}
        </div>
      )}

      {/* Random Surprise Note Modal */}
      <Modal
        open={Boolean(surpriseNote)}
        onClose={() => setSurpriseNote(null)}
        title="A Random Note For You"
        maxWidth="max-w-md"
      >
        {surpriseNote && (
          <div className="relative space-y-4 py-2 text-center">
            <BotanicalSprig
              variant="wreath"
              className="mx-auto w-24 opacity-70"
            />
            <span className="inline-block rounded-full bg-beige px-3 py-1 text-xs font-medium text-forest">
              {categoryMeta.get(surpriseNote.category)?.label}
            </span>
            <h3 className="font-serif-editorial text-2xl font-semibold text-forest">
              {surpriseNote.title}
            </h3>
            <p className="text-base leading-relaxed text-charcoal/85">
              &ldquo;{surpriseNote.content}&rdquo;
            </p>
            <div className="pt-3">
              <button
                type="button"
                onClick={revealSurprise}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-medium text-cream hover:bg-forest/90"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Draw Another Note</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Note Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingNote ? "Edit Entry" : "Add to Little Things"}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Section
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NoteCategory)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            >
              {NOTE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="A brief headline..."
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Message / Details
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write whatever is on your heart..."
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm leading-relaxed outline-none focus:border-forest"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Note"}
            </button>
          </div>
        </form>
      </Modal>

      <CelebrationToast message={toast} />
    </div>
  );
}
