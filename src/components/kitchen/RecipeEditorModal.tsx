"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  Repeat,
  Star,
  X,
} from "lucide-react";
import type {
  Recipe,
  RecipeCategory,
  RecipeDifficulty,
} from "@/types/journal";
import { RECIPE_CATEGORIES, RECIPE_DIFFICULTIES } from "@/lib/constants";
import { optimizeImagesForUpload } from "@/lib/image-optimize";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

interface DraftIngredient {
  name: string;
  quantity: string;
  unit: string;
}

interface DraftImage {
  id?: string;
  imagePath: string;
  imageUrl: string;
  caption: string;
}

export function RecipeEditorModal({
  open,
  onClose,
  initialRecipe,
  defaultChefName,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initialRecipe: Recipe | null;
  defaultChefName: string;
  onSaved: (recipe: Recipe, isNew: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverPhotoPath, setCoverPhotoPath] = useState<string | null>(null);
  const [coverPhotoPreview, setCoverPhotoPreview] = useState<string | null>(null);
  const [images, setImages] = useState<DraftImage[]>([]);
  const [prepTime, setPrepTime] = useState(15);
  const [cookTime, setCookTime] = useState(20);
  const [servings, setServings] = useState(2);
  const [difficulty, setDifficulty] = useState<RecipeDifficulty>("Easy");
  const [category, setCategory] =
    useState<RecipeCategory>("Bengali Specialities");
  const [tags, setTags] = useState<string[]>(["Bengali Specialities"]);
  const [cuisine, setCuisine] = useState("Home-cooked");
  const [personalNotes, setPersonalNotes] = useState("");
  const [cookedDate, setCookedDate] = useState("");
  const [cookedBy, setCookedBy] = useState(defaultChefName);
  const [isPastCollection, setIsPastCollection] = useState(false);
  const [cookAgain, setCookAgain] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [ingredients, setIngredients] = useState<DraftIngredient[]>([
    { name: "", quantity: "", unit: "" },
  ]);
  const [steps, setSteps] = useState<string[]>([""]);

  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingExtra, setUploadingExtra] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialRecipe) {
      setName(initialRecipe.name);
      setDescription(initialRecipe.description);
      setCoverPhotoPath(initialRecipe.coverPhotoPath);
      setCoverPhotoPreview(initialRecipe.coverPhotoUrl);
      setImages(
        initialRecipe.images.map((img) => ({
          id: img.id,
          imagePath: img.imagePath,
          imageUrl: img.imageUrl,
          caption: img.caption,
        }))
      );
      setPrepTime(initialRecipe.prepTimeMinutes);
      setCookTime(initialRecipe.cookTimeMinutes);
      setServings(initialRecipe.servings);
      setDifficulty(initialRecipe.difficulty);
      setCategory(initialRecipe.category);
      setTags(
        initialRecipe.tags.length > 0
          ? initialRecipe.tags
          : [initialRecipe.category]
      );
      setCuisine(initialRecipe.cuisine);
      setPersonalNotes(initialRecipe.personalNotes);
      setCookedDate(initialRecipe.cookedDate || "");
      setCookedBy(initialRecipe.cookedBy || defaultChefName);
      setIsPastCollection(initialRecipe.isPastCollection);
      setCookAgain(initialRecipe.cookAgain);
      setIsFavorite(initialRecipe.isFavorite);
      setIngredients(
        initialRecipe.ingredients.length > 0
          ? initialRecipe.ingredients.map((i) => ({
              name: i.name,
              quantity: i.quantity,
              unit: i.unit,
            }))
          : [{ name: "", quantity: "", unit: "" }]
      );
      setSteps(
        initialRecipe.steps.length > 0
          ? initialRecipe.steps.map((s) => s.instruction)
          : [""]
      );
    } else {
      setName("");
      setDescription("");
      setCoverPhotoPath(null);
      setCoverPhotoPreview(null);
      setImages([]);
      setPrepTime(15);
      setCookTime(20);
      setServings(2);
      setDifficulty("Easy");
      setCategory("Bengali Specialities");
      setTags(["Bengali Specialities"]);
      setCuisine("Home-cooked");
      setPersonalNotes("");
      setCookedDate(new Date().toISOString().slice(0, 10));
      setCookedBy(defaultChefName);
      setIsPastCollection(false);
      setCookAgain(true);
      setIsFavorite(false);
      setIngredients([{ name: "", quantity: "", unit: "" }]);
      setSteps([""]);
    }
  }, [open, initialRecipe, defaultChefName]);

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  }

  async function uploadFiles(files: File[]): Promise<
    { storagePath: string; url: string }[]
  > {
    const optimized = await optimizeImagesForUpload(files);
    const formData = new FormData();
    formData.append("folder", "recipes");
    optimized.forEach((f) => formData.append("files", f));
    const res = await fetch("/api/uploads", { method: "POST", body: formData });
    const data = (await res.json()) as {
      files?: { storagePath: string; url: string }[];
      error?: string;
    };
    if (!res.ok || !data.files) {
      throw new Error(data.error || "Photo upload failed.");
    }
    return data.files;
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    try {
      const [uploaded] = await uploadFiles([file]);
      setCoverPhotoPath(uploaded.storagePath);
      setCoverPhotoPreview(uploaded.url);
      setImages((prev) => {
        if (prev.some((i) => i.imagePath === uploaded.storagePath)) return prev;
        return [
          {
            imagePath: uploaded.storagePath,
            imageUrl: uploaded.url,
            caption: name.trim() || "Cover photograph",
          },
          ...prev,
        ];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cover upload failed.");
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  }

  async function handleExtraUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setUploadingExtra(true);
    setError(null);
    try {
      const uploaded = await uploadFiles(Array.from(fileList));
      setImages((prev) => [
        ...prev,
        ...uploaded.map((f) => ({
          imagePath: f.storagePath,
          imageUrl: f.url,
          caption: "",
        })),
      ]);
      if (!coverPhotoPath && uploaded[0]) {
        setCoverPhotoPath(uploaded[0].storagePath);
        setCoverPhotoPreview(uploaded[0].url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingExtra(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a recipe name.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const finalTags = Array.from(new Set([category, ...tags]));
      const payload = {
        name: name.trim(),
        description: description.trim(),
        coverPhotoPath: coverPhotoPath || images[0]?.imagePath || null,
        images: images.map((img) => ({
          id: img.id,
          imagePath: img.imagePath,
          caption: img.caption.trim(),
        })),
        prepTimeMinutes: Math.max(0, Number(prepTime) || 0),
        cookTimeMinutes: Math.max(0, Number(cookTime) || 0),
        servings: Math.max(1, Number(servings) || 2),
        difficulty,
        category,
        tags: finalTags,
        cuisine: cuisine.trim() || "Home-cooked",
        personalNotes: personalNotes.trim(),
        cookedDate: cookedDate || null,
        cookedBy: cookedBy.trim(),
        isPastCollection,
        cookAgain,
        isFavorite,
        ingredients: ingredients
          .filter((i) => i.name.trim())
          .map((i) => ({
            name: i.name.trim(),
            quantity: i.quantity.trim(),
            unit: i.unit.trim(),
          })),
        steps: steps
          .filter((s) => s.trim())
          .map((instruction) => ({ instruction: instruction.trim() })),
      };

      const res = await fetch(
        initialRecipe ? `/api/recipes/${initialRecipe.id}` : "/api/recipes",
        {
          method: initialRecipe ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json()) as { recipe?: Recipe; error?: string };
      if (!res.ok || !data.recipe) {
        setError(data.error || "Unable to save recipe.");
        setSaving(false);
        return;
      }

      onSaved(data.recipe, !initialRecipe);
      onClose();
    } catch {
      setError("Network error while saving recipe.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialRecipe ? "Edit Recipe" : "Add a Recipe to Our Little Kitchen"}
      subtitle="Save dishes you've cooked, family favourites, or recipes we want to make next."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Recipe Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Pomfret Fish Roast"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Short Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What makes this dish special or memorable?"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest focus:bg-cream"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Primary Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as RecipeCategory)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            >
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Cuisine
            </label>
            <input
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder="e.g., Bengali, Indo-Chinese, Italian"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">
                Prep (min)
              </label>
              <input
                type="number"
                min={0}
                value={prepTime}
                onChange={(e) => setPrepTime(Number(e.target.value))}
                className="w-full rounded-xl border border-border-soft bg-ivory/60 px-3 py-2 text-sm outline-none focus:border-forest"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">
                Cook (min)
              </label>
              <input
                type="number"
                min={0}
                value={cookTime}
                onChange={(e) => setCookTime(Number(e.target.value))}
                className="w-full rounded-xl border border-border-soft bg-ivory/60 px-3 py-2 text-sm outline-none focus:border-forest"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-charcoal/70">
                Servings
              </label>
              <input
                type="number"
                min={1}
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="w-full rounded-xl border border-border-soft bg-ivory/60 px-3 py-2 text-sm outline-none focus:border-forest"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as RecipeDifficulty)
              }
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            >
              {RECIPE_DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Date Cooked
              </label>
              <input
                type="date"
                value={cookedDate}
                onChange={(e) => setCookedDate(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-3 py-2.5 text-sm outline-none focus:border-forest"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Who Cooked It
              </label>
              <input
                type="text"
                value={cookedBy}
                onChange={(e) => setCookedBy(e.target.value)}
                placeholder="Name"
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-3 py-2.5 text-sm outline-none focus:border-forest"
              />
            </div>
          </div>
        </div>

        {/* Multiple Category Tags */}
        <div className="space-y-2">
          <span className="block text-xs font-medium uppercase tracking-wider text-charcoal/70">
            Tags (select all that fit)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {RECIPE_CATEGORIES.map((tag) => {
              const active = tags.includes(tag) || tag === category;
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

        {/* Status Toggles */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsFavorite((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              isFavorite
                ? "border-forest bg-forest text-cream"
                : "border-border-soft bg-ivory text-charcoal/75"
            )}
          >
            <Star className={cn("h-3.5 w-3.5", isFavorite && "fill-current")} />
            <span>Favourite</span>
          </button>

          <button
            type="button"
            onClick={() => setCookAgain((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              cookAgain
                ? "border-forest bg-forest text-cream"
                : "border-border-soft bg-ivory text-charcoal/75"
            )}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>Cook Again</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPastCollection((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              isPastCollection
                ? "border-olive bg-olive text-cream"
                : "border-border-soft bg-ivory text-charcoal/75"
            )}
          >
            <span>From Her Past Collection</span>
          </button>
        </div>

        {/* Cover & Additional Photographs */}
        <div className="space-y-3 rounded-2xl border border-border-soft bg-ivory/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif-editorial text-lg font-semibold text-forest">
                Dish Photographs
              </h3>
              <p className="text-xs text-charcoal/65">
                Upload a cover photograph and any additional angles or steps.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-forest/30 bg-cream px-3.5 py-1.5 text-xs font-medium text-forest hover:bg-beige/60">
                {uploadingCover ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                <span>{uploadingCover ? "Uploading..." : "Set Cover"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="sr-only"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5 text-xs font-medium text-cream hover:bg-forest/90">
                {uploadingExtra ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                <span>
                  {uploadingExtra ? "Uploading..." : "Add More Photos"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleExtraUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {coverPhotoPreview && (
            <div className="rounded-xl border border-border-soft bg-cream p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-olive">
                <span>Cover Photograph Preview</span>
                <button
                  type="button"
                  onClick={() => {
                    setCoverPhotoPath(null);
                    setCoverPhotoPreview(null);
                  }}
                  className="text-rose-800 hover:underline"
                >
                  Clear cover
                </button>
              </div>
              <img
                src={coverPhotoPreview}
                alt="Cover preview"
                className="max-h-56 w-full rounded-lg bg-beige/30 object-contain"
              />
            </div>
          )}

          {images.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {images.map((img, idx) => (
                <div
                  key={`${img.imagePath}-${idx}`}
                  className="polaroid-frame relative rounded-xl p-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove dish photo"
                    className="absolute right-3 top-3 z-10 rounded-full bg-charcoal/75 p-1 text-cream"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <img
                    src={img.imageUrl}
                    alt={img.caption || `Dish photo ${idx + 1}`}
                    className="max-h-48 w-full rounded-lg bg-beige/30 object-contain"
                  />
                  <div className="mt-2 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={img.caption}
                      onChange={(e) => {
                        const val = e.target.value;
                        setImages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, caption: val } : item
                          )
                        );
                      }}
                      placeholder="Photo caption..."
                      className="w-full rounded-lg border border-border-soft bg-ivory/70 px-2.5 py-1 text-xs outline-none focus:border-forest"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCoverPhotoPath(img.imagePath);
                        setCoverPhotoPreview(img.imageUrl);
                      }}
                      className="shrink-0 rounded-lg border border-border-soft bg-ivory px-2 py-1 text-[10px] font-medium text-forest hover:bg-beige"
                    >
                      Cover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Ingredients */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Ingredients (optional — leave blank if coming soon)
            </span>
            <button
              type="button"
              onClick={() =>
                setIngredients((prev) => [
                  ...prev,
                  { name: "", quantity: "", unit: "" },
                ])
              }
              className="text-xs font-medium text-forest hover:underline"
            >
              + Add Ingredient
            </button>
          </div>
          <div className="space-y-2">
            {ingredients.map((ing, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Qty"
                  value={ing.quantity}
                  onChange={(e) => {
                    const val = e.target.value;
                    setIngredients((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, quantity: val } : item
                      )
                    );
                  }}
                  className="col-span-3 rounded-xl border border-border-soft bg-ivory/60 px-2.5 py-2 text-xs outline-none focus:border-forest"
                />
                <input
                  type="text"
                  placeholder="Unit"
                  value={ing.unit}
                  onChange={(e) => {
                    const val = e.target.value;
                    setIngredients((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, unit: val } : item
                      )
                    );
                  }}
                  className="col-span-3 rounded-xl border border-border-soft bg-ivory/60 px-2.5 py-2 text-xs outline-none focus:border-forest"
                />
                <input
                  type="text"
                  placeholder="Ingredient name"
                  value={ing.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setIngredients((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, name: val } : item
                      )
                    );
                  }}
                  className="col-span-5 rounded-xl border border-border-soft bg-ivory/60 px-2.5 py-2 text-xs outline-none focus:border-forest"
                />
                <button
                  type="button"
                  onClick={() =>
                    setIngredients((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                    )
                  }
                  aria-label="Remove ingredient"
                  className="col-span-1 flex items-center justify-center text-charcoal/50 hover:text-rose-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Reorderable Preparation Steps */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Preparation Steps (add, remove, or reorder)
            </span>
            <button
              type="button"
              onClick={() => setSteps((prev) => [...prev, ""])}
              className="text-xs font-medium text-forest hover:underline"
            >
              + Add Step
            </button>
          </div>
          <div className="space-y-2">
            {steps.map((st, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="mt-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-beige text-[11px] font-semibold text-forest">
                  {idx + 1}
                </span>
                <textarea
                  rows={2}
                  value={st}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSteps((prev) =>
                      prev.map((item, i) => (i === idx ? val : item))
                    );
                  }}
                  placeholder={`Step ${idx + 1}...`}
                  className="w-full rounded-xl border border-border-soft bg-ivory/60 px-3 py-2 text-xs outline-none focus:border-forest"
                />
                <div className="flex shrink-0 flex-col gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => moveStep(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move step up"
                    className="rounded-md border border-border-soft p-1 text-charcoal/60 hover:bg-beige disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStep(idx, 1)}
                    disabled={idx === steps.length - 1}
                    aria-label="Move step down"
                    className="rounded-md border border-border-soft p-1 text-charcoal/60 hover:bg-beige disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSteps((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                    )
                  }
                  aria-label="Remove step"
                  className="mt-2 text-charcoal/50 hover:text-rose-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
            Personal Notes
          </label>
          <textarea
            rows={2}
            value={personalNotes}
            onChange={(e) => setPersonalNotes(e.target.value)}
            placeholder="Memories of eating this, or notes for next time..."
            className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
          />
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs text-rose-900">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploadingCover || uploadingExtra}
            className="rounded-full bg-forest px-6 py-2 text-sm font-medium text-cream shadow-sm hover:bg-forest/90 disabled:opacity-60"
          >
            {saving
              ? "Saving..."
              : initialRecipe
                ? "Save Changes"
                : "Save Recipe"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
