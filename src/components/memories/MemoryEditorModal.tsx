"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Star, Trash2, X } from "lucide-react";
import type { Memory } from "@/types/journal";
import { MEMORY_TAGS } from "@/lib/constants";
import { optimizeImagesForUpload } from "@/lib/image-optimize";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

interface DraftPhoto {
  id?: string;
  storagePath: string;
  url: string;
  caption: string;
  width?: number | null;
  height?: number | null;
}

export function MemoryEditorModal({
  open,
  onClose,
  initialMemory,
  defaultDate,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initialMemory: Memory | null;
  defaultDate: string;
  onSaved: (memory: Memory, isNew: boolean) => void;
}) {
  const [title, setTitle] = useState("");
  const [memoryDate, setMemoryDate] = useState(defaultDate);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<string[]>(["Date"]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialMemory) {
      setTitle(initialMemory.title);
      setMemoryDate(initialMemory.memoryDate);
      setLocation(initialMemory.location);
      setDescription(initialMemory.description);
      setTags(initialMemory.tags);
      setIsFavorite(initialMemory.isFavorite);
      setPhotos(
        initialMemory.photos.map((p) => ({
          id: p.id,
          storagePath: p.storagePath,
          url: p.url,
          caption: p.caption,
          width: p.width,
          height: p.height,
        }))
      );
    } else {
      setTitle("");
      setMemoryDate(defaultDate);
      setLocation("");
      setDescription("");
      setTags(["Date"]);
      setIsFavorite(false);
      setPhotos([]);
    }
  }, [open, initialMemory, defaultDate]);

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      const optimized = await optimizeImagesForUpload(Array.from(fileList));
      const formData = new FormData();
      formData.append("folder", "memories");
      for (const file of optimized) {
        formData.append("files", file);
      }

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        files?: {
          storagePath: string;
          url: string;
          width: number | null;
          height: number | null;
        }[];
        error?: string;
      };
      if (!res.ok || !data.files) {
        setError(data.error || "Could not upload selected photographs.");
        return;
      }
      setPhotos((prev) => [
        ...prev,
        ...data.files!.map((f) => ({
          storagePath: f.storagePath,
          url: f.url,
          caption: "",
          width: f.width,
          height: f.height,
        })),
      ]);
    } catch {
      setError("Failed to upload photographs.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !memoryDate) {
      setError("Please add a title and date for this memory.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        memoryDate,
        isPlaceholderDate: false,
        location: location.trim(),
        description: description.trim(),
        tags,
        isFavorite,
        photos: photos.map((p) => ({
          id: p.id,
          storagePath: p.storagePath,
          caption: p.caption.trim(),
          category: tags[0] || "Everyday",
          width: p.width ?? null,
          height: p.height ?? null,
        })),
      };

      const res = await fetch(
        initialMemory ? `/api/memories/${initialMemory.id}` : "/api/memories",
        {
          method: initialMemory ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json()) as { memory?: Memory; error?: string };
      if (!res.ok || !data.memory) {
        setError(data.error || "Unable to save memory.");
        setSaving(false);
        return;
      }

      onSaved(data.memory, !initialMemory);
      onClose();
    } catch {
      setError("Network error while saving memory.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialMemory ? "Edit Memory" : "Save a New Memory"}
      subtitle={
        initialMemory?.isPlaceholderDate
          ? "Set our real date, caption, location, and story below."
          : "Keep this moment in our shared calendar and scrapbook."
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Memory Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sunset walk by the lake"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm text-charcoal outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Date
            </label>
            <input
              type="date"
              required
              value={memoryDate}
              onChange={(e) => setMemoryDate(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm text-charcoal outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Where were we?"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm text-charcoal outline-none focus:border-forest focus:bg-cream"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
            Journal Entry / Description
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Write down what happened, how it felt, or a little detail you never want to forget..."
            className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm leading-relaxed text-charcoal outline-none focus:border-forest focus:bg-cream"
          />
        </div>

        {/* Tags & Favourite */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Tags
            </span>
            <button
              type="button"
              onClick={() => setIsFavorite((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition",
                isFavorite
                  ? "border-forest bg-forest text-cream"
                  : "border-border-soft bg-ivory text-charcoal/75 hover:border-sage"
              )}
            >
              <Star className={cn("h-3.5 w-3.5", isFavorite && "fill-current")} />
              <span>{isFavorite ? "Pinned Favourite" : "Pin as Favourite"}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MEMORY_TAGS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition",
                    active
                      ? "border-sage bg-sage/30 text-forest"
                      : "border-border-soft bg-ivory/70 text-charcoal/70 hover:bg-beige/60"
                  )}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Photos Upload & Individual Captions */}
        <div className="space-y-3 rounded-2xl border border-border-soft bg-ivory/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif-editorial text-lg font-semibold text-forest">
                Photographs
              </h3>
              <p className="text-xs text-charcoal/65">
                Upload one or more photographs and give each frame its own caption.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-forest px-3.5 py-2 text-xs font-medium text-cream transition hover:bg-forest/90">
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? "Uploading..." : "Add Photos"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={handleFileSelect}
                className="sr-only"
                disabled={uploading}
              />
            </label>
          </div>

          {photos.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {photos.map((photo, idx) => (
                <div
                  key={`${photo.storagePath}-${idx}`}
                  className="polaroid-frame relative rounded-xl p-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove photo"
                    className="absolute right-3.5 top-3.5 z-10 rounded-full bg-charcoal/70 p-1 text-cream transition hover:bg-charcoal"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <img
                    src={photo.url}
                    alt={photo.caption || `Memory photo ${idx + 1}`}
                    className="aspect-[4/3] w-full rounded-lg object-cover object-top"
                  />
                  <input
                    type="text"
                    value={photo.caption}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPhotos((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, caption: val } : item
                        )
                      );
                    }}
                    placeholder="Write a handwritten caption..."
                    className="mt-2 w-full rounded-lg border border-border-soft bg-ivory/70 px-2.5 py-1.5 font-hand text-base text-charcoal outline-none focus:border-forest"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-full bg-forest px-6 py-2 text-sm font-medium text-cream shadow-sm transition hover:bg-forest/90 disabled:opacity-60"
          >
            {saving ? "Saving..." : initialMemory ? "Save Changes" : "Save Memory"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
