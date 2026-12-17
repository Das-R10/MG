"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownUp,
  BookOpenCheck,
  Check,
  Edit3,
  MessageSquareHeart,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  AuthUser,
  HeartbreakNotebookEntry,
  NotebookEntryStatus,
} from "@/types/journal";
import { BotanicalSprig } from "@/components/ui/BotanicalAccent";
import { Modal } from "@/components/ui/Modal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import { cn, formatDisplayDate } from "@/lib/utils";

export function NotebookWorkspace({
  user,
  initialEntries,
}: {
  user: AuthUser;
  initialEntries: HeartbreakNotebookEntry[];
}) {
  const [entries, setEntries] =
    useState<HeartbreakNotebookEntry[]>(initialEntries);
  const [statusFilter, setStatusFilter] = useState<
    "all" | NotebookEntryStatus
  >("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  // Compose / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] =
    useState<HeartbreakNotebookEntry | null>(null);
  const [title, setTitle] = useState("");
  const [whatHappened, setWhatHappened] = useState("");
  const [howItFelt, setHowItFelt] = useState("");
  const [wishDifferently, setWishDifferently] = useState("");
  const [entryDate, setEntryDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Private response inline state
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseDraft, setResponseDraft] = useState("");
  const [savingResponse, setSavingResponse] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] =
    useState<HeartbreakNotebookEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  const visibleEntries = useMemo(() => {
    const list = entries.filter((e) =>
      statusFilter === "all" ? true : e.status === statusFilter
    );
    return [...list].sort((a, b) => {
      const da = a.entryDate || a.createdAt;
      const db = b.entryDate || b.createdAt;
      return sortOrder === "newest"
        ? db.localeCompare(da)
        : da.localeCompare(db);
    });
  }, [entries, statusFilter, sortOrder]);

  function openCreate() {
    setEditingEntry(null);
    setTitle("");
    setWhatHappened("");
    setHowItFelt("");
    setWishDifferently("");
    setEntryDate("");
    setFormError(null);
    setEditorOpen(true);
  }

  function openEdit(entry: HeartbreakNotebookEntry) {
    setEditingEntry(entry);
    setTitle(entry.title);
    setWhatHappened(entry.whatHappened);
    setHowItFelt(entry.howItFelt);
    setWishDifferently(entry.wishDifferently);
    setEntryDate(entry.entryDate || "");
    setFormError(null);
    setEditorOpen(true);
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !whatHappened.trim()) {
      setFormError("Please share a title and what happened.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        title: title.trim(),
        whatHappened: whatHappened.trim(),
        howItFelt: howItFelt.trim(),
        wishDifferently: wishDifferently.trim(),
        entryDate: entryDate || null,
      };

      const res = await fetch(
        editingEntry ? `/api/notebook/${editingEntry.id}` : "/api/notebook",
        {
          method: editingEntry ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json()) as {
        entry?: HeartbreakNotebookEntry;
        error?: string;
      };
      if (!res.ok || !data.entry) {
        setFormError(data.error || "Could not save entry.");
        return;
      }

      if (editingEntry) {
        setEntries((prev) =>
          prev.map((item) => (item.id === data.entry!.id ? data.entry! : item))
        );
        showToast("Page updated");
      } else {
        setEntries((prev) => [data.entry!, ...prev]);
        showToast("Saved safely to our notebook");
      }
      setEditorOpen(false);
    } catch {
      setFormError("Network error while saving entry.");
    } finally {
      setSaving(false);
    }
  }

  async function patchEntry(
    id: string,
    patch: Partial<{
      status: NotebookEntryStatus;
      isAcknowledged: boolean;
      partnerResponse: string;
    }>,
    toastMessage?: string
  ) {
    setActionError(null);
    try {
      const res = await fetch(`/api/notebook/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        entry?: HeartbreakNotebookEntry;
        error?: string;
      };
      if (!res.ok || !data.entry) {
        setActionError(data.error || "Could not update entry.");
        return false;
      }
      setEntries((prev) =>
        prev.map((item) => (item.id === id ? data.entry! : item))
      );
      if (toastMessage) showToast(toastMessage);
      return true;
    } catch {
      setActionError("Network error while updating entry.");
      return false;
    }
  }

  async function handleSaveResponse(e: React.FormEvent, entryId: string) {
    e.preventDefault();
    setSavingResponse(true);
    const ok = await patchEntry(
      entryId,
      { partnerResponse: responseDraft },
      "Response saved"
    );
    setSavingResponse(false);
    if (ok) {
      setRespondingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/notebook/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setActionError("Unable to remove entry.");
        return;
      }
      setEntries((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast("Entry removed");
    } catch {
      setActionError("Network error while deleting entry.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Calm Paper Header */}
      <section className="relative overflow-hidden rounded-[2rem] border border-border-soft bg-beige/75 px-6 py-8 shadow-sm sm:px-10 sm:py-10">
        <BotanicalSprig
          variant="olive"
          className="pointer-events-none -right-3 top-2 w-24 opacity-30 sm:right-4"
        />

        <div className="relative z-10 max-w-2xl space-y-3">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
            A Quiet Private Notebook
          </p>
          <h1 className="font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
            Things I Need You To Understand
          </h1>
          <p className="text-sm leading-relaxed text-charcoal/80 sm:text-base">
            A little space where you can tell me what hurt you, what bothered
            you, and what I need to do better.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-medium text-cream shadow-sm transition hover:bg-forest/90"
            >
              <Plus className="h-4 w-4" />
              <span>Write an Entry</span>
            </button>
          </div>
        </div>
      </section>

      {/* Gentle Filter & Chronological Sort Controls (no counters or scores) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "All Entries" },
              { id: "unresolved", label: "Unresolved" },
              { id: "addressed", label: "Addressed" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                statusFilter === tab.id
                  ? "border-forest bg-forest text-cream"
                  : "border-border-soft bg-cream text-charcoal/75 hover:border-sage"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3.5 py-1.5 text-xs font-medium text-forest hover:border-sage"
        >
          <ArrowDownUp className="h-3.5 w-3.5" />
          <span>{sortOrder === "newest" ? "Newest first" : "Oldest first"}</span>
        </button>
      </div>

      {actionError && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          {actionError}
        </div>
      )}

      {/* Notebook Pages */}
      {visibleEntries.length === 0 ? (
        <div className="notebook-paper rounded-3xl border border-border-soft p-10 text-center shadow-sm sm:p-14">
          <BotanicalSprig
            variant="wreath"
            className="mx-auto mb-3 w-24 opacity-60"
          />
          <h2 className="font-serif-editorial text-2xl font-semibold text-forest">
            An open, quiet page
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-charcoal/70">
            Whenever something weighs on your heart or feels unspoken, you can
            write it down here at your own pace.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-forest/30 bg-ivory px-5 py-2 text-xs font-medium text-forest hover:bg-beige"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Write first entry</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleEntries.map((entry, idx) => {
            const isResponding = respondingId === entry.id;
            return (
              <motion.article
                key={entry.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
                className="notebook-paper relative overflow-hidden rounded-3xl border border-border-soft p-6 shadow-sm sm:p-8"
              >
                {/* Subtle left notebook margin rule */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-5 hidden w-px bg-rose-300/40 sm:block"
                />

                <div className="space-y-5 sm:pl-5">
                  {/* Top Metadata & Actions */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-soft/80 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-olive">
                        <span>
                          {entry.entryDate
                            ? formatDisplayDate(entry.entryDate)
                            : formatDisplayDate(entry.createdAt.slice(0, 10))}
                        </span>
                        {entry.authorName && (
                          <span>· Written by {entry.authorName}</span>
                        )}
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                            entry.status === "addressed"
                              ? "bg-sage/30 text-forest"
                              : "bg-beige text-charcoal/80"
                          )}
                        >
                          {entry.status === "addressed"
                            ? "Addressed"
                            : "Unresolved"}
                        </span>
                        {entry.isAcknowledged && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sage/60 bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-forest">
                            <BookOpenCheck className="h-3 w-3" />
                            <span>Acknowledged</span>
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
                        {entry.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(entry)}
                        aria-label="Edit entry"
                        className="rounded-full border border-border-soft bg-ivory p-2 text-charcoal/70 hover:border-sage hover:text-forest"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(entry)}
                        aria-label="Delete entry"
                        className="rounded-full border border-border-soft bg-ivory p-2 text-charcoal/70 hover:border-rose-300 hover:text-rose-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Structured Honest Prompts */}
                  <div className="space-y-4 text-sm leading-8 text-charcoal/90 sm:text-[15px]">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-olive">
                        What happened
                      </h3>
                      <p className="mt-1 whitespace-pre-line">
                        {entry.whatHappened}
                      </p>
                    </div>

                    {entry.howItFelt && (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-olive">
                          How it made me feel
                        </h3>
                        <p className="mt-1 whitespace-pre-line">
                          {entry.howItFelt}
                        </p>
                      </div>
                    )}

                    {entry.wishDifferently && (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-olive">
                          What I wish had happened differently
                        </h3>
                        <p className="mt-1 whitespace-pre-line">
                          {entry.wishDifferently}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Private Response Block */}
                  {entry.partnerResponse && !isResponding && (
                    <div className="rounded-2xl border border-sage/50 bg-ivory/90 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2 text-xs text-olive">
                        <span className="font-medium text-forest">
                          Response from {entry.respondedBy || user.displayName}
                        </span>
                        {entry.respondedAt && (
                          <span>
                            {formatDisplayDate(entry.respondedAt.slice(0, 10))}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-charcoal/85">
                        {entry.partnerResponse}
                      </p>
                    </div>
                  )}

                  {isResponding && (
                    <form
                      onSubmit={(e) => handleSaveResponse(e, entry.id)}
                      className="space-y-3 rounded-2xl border border-border-soft bg-ivory/95 p-4"
                    >
                      <label className="block text-xs font-medium uppercase tracking-wider text-forest">
                        Your Private Response
                      </label>
                      <textarea
                        rows={4}
                        value={responseDraft}
                        onChange={(e) => setResponseDraft(e.target.value)}
                        placeholder="Listen gently, acknowledge what hurt, and write honestly..."
                        className="w-full rounded-2xl border border-border-soft bg-cream px-4 py-2.5 text-sm leading-relaxed outline-none focus:border-forest"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRespondingId(null)}
                          className="rounded-full border border-border-soft px-3.5 py-1.5 text-xs text-charcoal/75 hover:bg-beige"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingResponse}
                          className="rounded-full bg-forest px-4 py-1.5 text-xs font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
                        >
                          {savingResponse ? "Saving..." : "Save Response"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Respectful Action Bar */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-border-soft/80 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setRespondingId(entry.id);
                        setResponseDraft(entry.partnerResponse);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-ivory px-3.5 py-1.5 text-xs font-medium text-forest transition hover:border-sage"
                    >
                      <MessageSquareHeart className="h-3.5 w-3.5" />
                      <span>
                        {entry.partnerResponse
                          ? "Edit Response"
                          : "Write a Response"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        patchEntry(
                          entry.id,
                          { isAcknowledged: !entry.isAcknowledged },
                          !entry.isAcknowledged
                            ? "Marked as acknowledged"
                            : "Acknowledgement cleared"
                        )
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                        entry.isAcknowledged
                          ? "border-forest bg-forest text-cream"
                          : "border-border-soft bg-ivory text-forest hover:border-sage"
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {entry.isAcknowledged ? "Acknowledged" : "Acknowledge"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        patchEntry(
                          entry.id,
                          {
                            status:
                              entry.status === "addressed"
                                ? "unresolved"
                                : "addressed",
                          },
                          entry.status === "addressed"
                            ? "Marked as unresolved"
                            : "Marked as addressed"
                        )
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                        entry.status === "addressed"
                          ? "border-sage bg-sage/30 text-forest"
                          : "border-border-soft bg-ivory text-charcoal/75 hover:border-sage"
                      )}
                    >
                      <span>
                        {entry.status === "addressed"
                          ? "Mark Unresolved"
                          : "Mark as Addressed"}
                      </span>
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Distraction-Free Compose / Edit Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={
          editingEntry ? "Edit Notebook Entry" : "Write in Our Notebook"
        }
        subtitle="Take your time. Everything written here stays strictly between the two of us."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What is on your mind?"
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest focus:bg-cream"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Date (optional)
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-3.5 py-2.5 text-sm outline-none focus:border-forest focus:bg-cream"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              What happened
            </label>
            <textarea
              rows={4}
              required
              value={whatHappened}
              onChange={(e) => setWhatHappened(e.target.value)}
              placeholder="Write honestly about what happened..."
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm leading-relaxed outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              How it made me feel
            </label>
            <textarea
              rows={3}
              value={howItFelt}
              onChange={(e) => setHowItFelt(e.target.value)}
              placeholder="What did it make you feel in that moment?"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm leading-relaxed outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              What I wish you had done differently
            </label>
            <textarea
              rows={3}
              value={wishDifferently}
              onChange={(e) => setWishDifferently(e.target.value)}
              placeholder="What would have helped or made you feel cared for?"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm leading-relaxed outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          {formError && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs text-rose-900">
              {formError}
            </div>
          )}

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
              className="rounded-full bg-forest px-6 py-2 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              {saving ? "Saving..." : editingEntry ? "Save Changes" : "Save Entry"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove Entry?"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-charcoal/80">
              Remove <strong>{deleteTarget.title}</strong> from the notebook?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-border-soft px-4 py-2 text-sm"
              >
                Keep Entry
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="rounded-full bg-rose-700 px-5 py-2 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {deleting ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <CelebrationToast message={toast} />
    </div>
  );
}
