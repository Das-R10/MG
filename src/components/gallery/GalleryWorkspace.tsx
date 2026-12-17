"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  ImagePlus,
  Loader2,
  Maximize2,
  Trash2,
  X,
} from "lucide-react";
import type { MemoryPhoto } from "@/types/journal";
import { GALLERY_CATEGORIES } from "@/lib/constants";
import { optimizeImagesForUpload } from "@/lib/image-optimize";
import { Modal } from "@/components/ui/Modal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import { cn, formatDisplayDate } from "@/lib/utils";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const ROTATIONS = [
  "-rotate-[0.9deg]",
  "rotate-[0.8deg]",
  "-rotate-[0.5deg]",
  "rotate-[0.9deg]",
  "-rotate-[0.7deg]",
];

export function GalleryWorkspace({
  initialPhotos,
}: {
  initialPhotos: MemoryPhoto[];
}) {
  const [photos, setPhotos] = useState<MemoryPhoto[]>(initialPhotos);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("All");
  const [monthFilter, setMonthFilter] = useState("All");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadDate, setUploadDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [uploadCategory, setUploadCategory] = useState("Everyday");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [editingPhoto, setEditingPhoto] = useState<MemoryPhoto | null>(null);
  const [editCaption, setEditCaption] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    photos.forEach((p) => {
      if (p.takenDate) years.add(p.takenDate.slice(0, 4));
    });
    return Array.from(years).sort().reverse();
  }, [photos]);

  const categoriesInUse = useMemo(() => {
    const set = new Set<string>(GALLERY_CATEGORIES);
    photos.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (categoryFilter !== "All" && p.category !== categoryFilter) {
        return false;
      }
      if (yearFilter !== "All") {
        if (!p.takenDate || !p.takenDate.startsWith(yearFilter)) return false;
      }
      if (monthFilter !== "All") {
        if (!p.takenDate || p.takenDate.slice(5, 7) !== monthFilter)
          return false;
      }
      return true;
    });
  }, [photos, categoryFilter, yearFilter, monthFilter]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight") {
        setLightboxIdx((i) =>
          i === null ? null : (i + 1) % filteredPhotos.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIdx((i) =>
          i === null
            ? null
            : (i - 1 + filteredPhotos.length) % filteredPhotos.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, filteredPhotos.length]);

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setUploadError("Please choose at least one photograph.");
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const optimized = await optimizeImagesForUpload(selectedFiles);
      const formData = new FormData();
      formData.append("folder", "memories");
      optimized.forEach((f) => formData.append("files", f));

      const uploadRes = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const uploadJson = (await uploadRes.json()) as {
        files?: {
          storagePath: string;
          width: number | null;
          height: number | null;
        }[];
        error?: string;
      };
      if (!uploadRes.ok || !uploadJson.files) {
        setUploadError(uploadJson.error || "Upload failed.");
        setUploading(false);
        return;
      }

      const saveRes = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photos: uploadJson.files.map((f) => ({
            storagePath: f.storagePath,
            caption: uploadCaption,
            takenDate: uploadDate || null,
            category: uploadCategory,
            width: f.width,
            height: f.height,
          })),
        }),
      });
      const saveJson = (await saveRes.json()) as {
        photos?: MemoryPhoto[];
        error?: string;
      };
      if (!saveRes.ok || !saveJson.photos) {
        setUploadError(saveJson.error || "Could not save photos to gallery.");
        setUploading(false);
        return;
      }

      setPhotos((prev) => [...saveJson.photos!, ...prev]);
      setSelectedFiles([]);
      setUploadCaption("");
      setUploadOpen(false);
      showToast("Added to Our Album");
    } catch {
      setUploadError("Network error while uploading.");
    } finally {
      setUploading(false);
    }
  }

  function openEdit(photo: MemoryPhoto) {
    setEditingPhoto(photo);
    setEditCaption(photo.caption);
    setEditDate(photo.takenDate || "");
    setEditCategory(photo.category || "Everyday");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPhoto) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/gallery/${editingPhoto.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caption: editCaption,
          takenDate: editDate || null,
          category: editCategory,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { photo: MemoryPhoto };
        setPhotos((prev) =>
          prev.map((p) => (p.id === data.photo.id ? data.photo : p))
        );
        setEditingPhoto(null);
        showToast("Photo details updated");
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/gallery/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      if (lightboxIdx !== null) setLightboxIdx(null);
      showToast("Photo removed from album");
    }
  }

  const activeLightboxPhoto =
    lightboxIdx !== null ? filteredPhotos[lightboxIdx] : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
            Our Album
          </p>
          <h1 className="mt-1 font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
            Our Memories Gallery
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-charcoal/70">
            Printed-paper frames preserving every portrait and landscape moment
            in its original aspect ratio. Click any photograph to view it
            fullscreen.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-medium text-cream shadow-sm transition hover:bg-forest/90"
        >
          <ImagePlus className="h-4 w-4" />
          <span>Upload Photos</span>
        </button>
      </div>

      {/* Filters: Category, Year, Month */}
      <div className="journal-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {categoriesInUse.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                categoryFilter === cat
                  ? "border-forest bg-forest text-cream"
                  : "border-border-soft bg-ivory/75 text-charcoal/75 hover:border-sage"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-full border border-border-soft bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal outline-none focus:border-forest"
          >
            <option value="All">All years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-full border border-border-soft bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal outline-none focus:border-forest"
          >
            <option value="All">All months</option>
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={String(idx + 1).padStart(2, "0")}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Masonry Collage — Preserving Exact Portrait & Landscape Ratios */}
      {filteredPhotos.length === 0 ? (
        <div className="journal-card rounded-3xl p-12 text-center">
          <p className="font-serif-editorial text-2xl text-forest">
            No photographs in this filter yet
          </p>
          <p className="mt-2 text-sm text-charcoal/70">
            Reset the filters or upload a new memory from your phone or computer.
          </p>
        </div>
      ) : (
        <div className="columns-1 gap-6 space-y-6 sm:columns-2 lg:columns-3">
          {filteredPhotos.slice(0, visibleCount).map((photo, idx) => (
            <motion.figure
              key={photo.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
              className={cn(
                "polaroid-frame group relative mb-6 break-inside-avoid rounded-2xl p-3.5 transition duration-300 hover:rotate-0 hover:shadow-xl",
                ROTATIONS[idx % ROTATIONS.length]
              )}
            >
              <div className="relative overflow-hidden rounded-xl bg-beige/40">
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="block w-full cursor-zoom-in text-left"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || "Our photograph"}
                    loading="lazy"
                    className="h-auto w-full object-contain transition duration-500 group-hover:scale-[1.02]"
                  />
                </button>

                {/* Hover Action Pill */}
                <div className="absolute right-2.5 top-2.5 flex items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label="Open fullscreen"
                    className="rounded-full bg-cream/90 p-1.5 text-forest shadow-sm hover:bg-cream"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(photo)}
                    aria-label="Edit photo"
                    className="rounded-full bg-cream/90 p-1.5 text-forest shadow-sm hover:bg-cream"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(photo.id)}
                    aria-label="Delete photo"
                    className="rounded-full bg-cream/90 p-1.5 text-rose-800 shadow-sm hover:bg-cream"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <figcaption className="pt-3">
                {photo.caption && (
                  <p className="font-hand text-xl leading-snug text-charcoal/90">
                    {photo.caption}
                  </p>
                )}
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-charcoal/60">
                  <span className="rounded-full bg-beige/70 px-2.5 py-0.5 font-medium text-forest">
                    {photo.category}
                  </span>
                  <span>
                    {photo.takenDate ? formatDisplayDate(photo.takenDate) : "Undated"}
                  </span>
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      )}

      {filteredPhotos.length > visibleCount && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 12)}
            className="rounded-full border border-border-soft bg-cream px-6 py-2.5 text-sm font-medium text-forest shadow-xs transition hover:border-sage hover:bg-beige/60"
          >
            Load more photographs ({filteredPhotos.length - visibleCount} remaining)
          </button>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {activeLightboxPhoto && lightboxIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-charcoal/92 p-4 backdrop-blur-sm"
          >
            <div className="flex w-full max-w-5xl items-center justify-between pb-3 text-cream">
              <span className="text-xs tracking-wider text-ivory/75">
                {lightboxIdx + 1} / {filteredPhotos.length} ·{" "}
                {activeLightboxPhoto.category}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close lightbox"
                className="rounded-full border border-ivory/25 bg-charcoal/50 p-2 text-cream hover:bg-ivory/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex max-h-[78vh] w-full max-w-5xl items-center justify-center">
              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + filteredPhotos.length) %
                        filteredPhotos.length
                    )
                  }
                  aria-label="Previous photo"
                  className="absolute left-2 z-10 rounded-full bg-cream/90 p-2.5 text-forest shadow-lg transition hover:bg-cream sm:left-4"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <motion.img
                key={activeLightboxPhoto.id}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                src={activeLightboxPhoto.url}
                alt={activeLightboxPhoto.caption || "Memory photograph"}
                className="max-h-[76vh] max-w-full rounded-2xl border-4 border-cream object-contain shadow-2xl"
              />

              {filteredPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % filteredPhotos.length)
                  }
                  aria-label="Next photo"
                  className="absolute right-2 z-10 rounded-full bg-cream/90 p-2.5 text-forest shadow-lg transition hover:bg-cream sm:right-4"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mt-4 max-w-2xl text-center text-cream">
              {activeLightboxPhoto.caption && (
                <p className="font-hand text-2xl text-ivory">
                  {activeLightboxPhoto.caption}
                </p>
              )}
              {activeLightboxPhoto.takenDate && (
                <p className="mt-1 text-xs text-ivory/70">
                  {formatDisplayDate(activeLightboxPhoto.takenDate)}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Multiple Photos Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Add Photographs to Our Album"
        subtitle="Select one or more photographs from your device."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Choose Photographs
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={(e) =>
                setSelectedFiles(e.target.files ? Array.from(e.target.files) : [])
              }
              className="w-full rounded-2xl border border-dashed border-sage bg-ivory/60 px-4 py-4 text-sm text-charcoal"
            />
            {selectedFiles.length > 0 && (
              <p className="mt-1.5 text-xs text-forest">
                {selectedFiles.length} photograph(s) selected
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Caption
            </label>
            <input
              type="text"
              value={uploadCaption}
              onChange={(e) => setUploadCaption(e.target.value)}
              placeholder="A handwritten note for these frames..."
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Date Taken
              </label>
              <input
                type="date"
                value={uploadDate}
                onChange={(e) => setUploadDate(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Album / Category
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
              >
                {GALLERY_CATEGORIES.filter((c) => c !== "All").map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {uploadError && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs text-rose-900">
              {uploadError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{uploading ? "Uploading..." : "Save to Album"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Photo Modal */}
      <Modal
        open={Boolean(editingPhoto)}
        onClose={() => setEditingPhoto(null)}
        title="Edit Photo Details"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Caption
            </label>
            <input
              type="text"
              value={editCaption}
              onChange={(e) => setEditCaption(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Date Taken
            </label>
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Album / Category
            </label>
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            >
              {GALLERY_CATEGORIES.filter((c) => c !== "All").map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingPhoto(null)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              {savingEdit ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <CelebrationToast message={toast} />
    </div>
  );
}
