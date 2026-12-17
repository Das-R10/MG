"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChefHat,
  Circle,
  Clock,
  Edit3,
  Flame,
  Printer,
  Repeat,
  Star,
  Trash2,
  Users,
  Utensils,
  X,
} from "lucide-react";
import type { AuthUser, Recipe } from "@/types/journal";
import { RecipeEditorModal } from "@/components/kitchen/RecipeEditorModal";
import { Modal } from "@/components/ui/Modal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import { cn, formatDisplayDate } from "@/lib/utils";

export function RecipeDetailView({
  user,
  initialRecipe,
}: {
  user: AuthUser;
  initialRecipe: Recipe;
}) {
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe>(initialRecipe);
  const [cookingMode, setCookingMode] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(
    new Set()
  );
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());

  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const existingMyRating = useMemo(
    () => recipe.ratings.find((r) => r.userId === user.id) || null,
    [recipe.ratings, user.id]
  );
  const [myRating, setMyRating] = useState<number>(
    existingMyRating?.rating || 5
  );
  const [myReview, setMyReview] = useState<string>(
    existingMyRating?.review || ""
  );
  const [savingRating, setSavingRating] = useState(false);

  const [journalOpen, setJournalOpen] = useState(false);
  const [jDate, setJDate] = useState(new Date().toISOString().slice(0, 10));
  const [jCookedBy, setJCookedBy] = useState(user.displayName);
  const [jNotes, setJNotes] = useState("");
  const [savingJournal, setSavingJournal] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function toggleFavorite() {
    const res = await fetch(`/api/recipes/${recipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: !recipe.isFavorite }),
    });
    if (res.ok) {
      const data = (await res.json()) as { recipe: Recipe };
      setRecipe(data.recipe);
      showToast(
        data.recipe.isFavorite
          ? "Saved to Favourite Recipes"
          : "Removed from Favourites"
      );
    }
  }

  async function toggleCookAgain() {
    const res = await fetch(`/api/recipes/${recipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cookAgain: !recipe.cookAgain }),
    });
    if (res.ok) {
      const data = (await res.json()) as { recipe: Recipe };
      setRecipe(data.recipe);
      showToast(
        data.recipe.cookAgain
          ? "Marked as Cook Again"
          : "Removed Cook Again mark"
      );
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/recipes/${recipe.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/kitchen");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  async function handleSaveRating(e: React.FormEvent) {
    e.preventDefault();
    setSavingRating(true);
    try {
      const res = await fetch(`/api/recipes/${recipe.id}/rating`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: myRating, review: myReview }),
      });
      if (res.ok) {
        const data = (await res.json()) as { recipe: Recipe };
        setRecipe(data.recipe);
        showToast("Your rating was saved");
      }
    } finally {
      setSavingRating(false);
    }
  }

  async function handleLogCooked(e: React.FormEvent) {
    e.preventDefault();
    setSavingJournal(true);
    try {
      const res = await fetch("/api/cooking-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: recipe.id,
          recipeTitle: recipe.name,
          cookedDate: jDate,
          cookedBy: jCookedBy.trim() || user.displayName,
          photoPath: recipe.coverPhotoPath,
          rating: myRating,
          notes: jNotes.trim(),
        }),
      });
      if (res.ok) {
        setJournalOpen(false);
        setJNotes("");
        showToast("Logged in Our Food Journal");
      }
    } finally {
      setSavingJournal(false);
    }
  }

  const allPhotos = useMemo(() => {
    const list: { url: string; caption: string }[] = [];
    if (recipe.coverPhotoUrl) {
      list.push({ url: recipe.coverPhotoUrl, caption: recipe.name });
    }
    for (const img of recipe.images) {
      if (!list.some((item) => item.url === img.imageUrl)) {
        list.push({ url: img.imageUrl, caption: img.caption || recipe.name });
      }
    }
    return list;
  }, [recipe]);

  const stepProgress =
    recipe.steps.length > 0
      ? Math.round((completedSteps.size / recipe.steps.length) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/kitchen"
          className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-4 py-2 text-xs font-medium text-forest hover:border-sage sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Our Little Kitchen</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCookingMode((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition sm:text-sm",
              cookingMode
                ? "border-forest bg-forest text-cream"
                : "border-sage bg-cream text-forest hover:bg-sage/20"
            )}
          >
            <Flame className="h-4 w-4" />
            <span>{cookingMode ? "Exit Cooking Mode" : "Cooking Mode"}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-cream px-3.5 py-2 text-xs font-medium text-charcoal/80 hover:border-sage sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-medium text-cream hover:bg-forest/90 sm:text-sm"
          >
            <Edit3 className="h-4 w-4" />
            <span>Edit Recipe</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            aria-label="Delete recipe"
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-cream px-3.5 py-2 text-xs font-medium text-rose-800 hover:bg-rose-50 sm:text-sm"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero Header & Cover Photograph (Hidden in distraction-free Cooking Mode) */}
      {!cookingMode && (
        <section className="journal-card grid items-center gap-8 rounded-[2rem] p-5 sm:p-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            {recipe.coverPhotoUrl ? (
              <button
                type="button"
                onClick={() =>
                  setLightboxImage({
                    url: recipe.coverPhotoUrl!,
                    caption: recipe.name,
                  })
                }
                className="polaroid-frame block w-full cursor-zoom-in rounded-2xl p-3"
              >
                <img
                  src={recipe.coverPhotoUrl}
                  alt={recipe.name}
                  className="max-h-[500px] w-full rounded-xl bg-beige/30 object-contain"
                />
              </button>
            ) : (
              <div className="flex aspect-[3/4] items-center justify-center rounded-2xl border border-border-soft bg-beige/45 font-hand text-2xl text-olive">
                No cover photograph yet
              </div>
            )}
          </div>

          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-forest px-3 py-1 text-xs font-medium text-cream">
                {recipe.category}
              </span>
              {recipe.isPastCollection && (
                <span className="rounded-full bg-beige px-3 py-1 text-xs font-medium text-forest">
                  From Her Past Collection
                </span>
              )}
              {recipe.tags
                .filter((t) => t !== recipe.category)
                .map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-border-soft bg-ivory px-3 py-1 text-xs text-charcoal/80"
                  >
                    {tag}
                  </span>
                ))}
            </div>

            <h1 className="font-serif-editorial text-4xl font-semibold text-forest sm:text-5xl">
              {recipe.name}
            </h1>

            {recipe.description && (
              <p className="text-base leading-relaxed text-charcoal/80">
                {recipe.description}
              </p>
            )}

            {/* Metadata Pills */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border-soft bg-ivory/80 p-4 text-xs sm:grid-cols-4 sm:text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-olive" />
                <div>
                  <span className="block text-[11px] text-charcoal/60">
                    Prep / Cook
                  </span>
                  <strong className="text-forest">
                    {recipe.prepTimeMinutes}m / {recipe.cookTimeMinutes}m
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-olive" />
                <div>
                  <span className="block text-[11px] text-charcoal/60">
                    Servings
                  </span>
                  <strong className="text-forest">{recipe.servings}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-olive" />
                <div>
                  <span className="block text-[11px] text-charcoal/60">
                    Difficulty
                  </span>
                  <strong className="text-forest">{recipe.difficulty}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-olive" />
                <div>
                  <span className="block text-[11px] text-charcoal/60">
                    Cooked
                  </span>
                  <strong className="text-forest">
                    {recipe.cookedDate
                      ? formatDisplayDate(recipe.cookedDate)
                      : recipe.cuisine || "Anytime"}
                  </strong>
                </div>
              </div>
            </div>

            {recipe.personalNotes && (
              <div className="rounded-2xl border border-sage/50 bg-sage/15 px-4 py-3 text-sm italic text-forest">
                &ldquo;{recipe.personalNotes}&rdquo;
              </div>
            )}

            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleFavorite}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition",
                  recipe.isFavorite
                    ? "border-forest bg-forest text-cream"
                    : "border-border-soft bg-ivory text-forest hover:border-sage"
                )}
              >
                <Star
                  className={cn(
                    "h-3.5 w-3.5",
                    recipe.isFavorite && "fill-current"
                  )}
                />
                <span>
                  {recipe.isFavorite ? "Favourited" : "Mark Favourite"}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleCookAgain}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition",
                  recipe.cookAgain
                    ? "border-forest bg-forest text-cream"
                    : "border-border-soft bg-ivory text-forest hover:border-sage"
                )}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>{recipe.cookAgain ? "Cook Again ✓" : "Cook Again"}</span>
              </button>

              <button
                type="button"
                onClick={() => setJournalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-ivory px-4 py-2 text-xs font-medium text-forest hover:border-sage"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Log in Food Journal</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Distraction-Free Cooking Mode Banner */}
      {cookingMode && (
        <div className="rounded-3xl border border-forest/25 bg-forest px-6 py-5 text-cream shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs uppercase tracking-widest text-ivory/75">
                Distraction-Free Cooking Mode
              </span>
              <h2 className="font-serif-editorial text-3xl font-semibold">
                {recipe.name}
              </h2>
            </div>
            {recipe.steps.length > 0 && (
              <div className="text-right">
                <span className="block text-xs text-ivory/80">
                  Progress: {completedSteps.size} / {recipe.steps.length} steps
                </span>
                <div className="mt-1 h-2 w-40 overflow-hidden rounded-full bg-ivory/25">
                  <div
                    className="h-full bg-ivory transition-all duration-300"
                    style={{ width: `${stepProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ingredients Checklist & Step-by-Step Instructions */}
      <section className="grid gap-8 lg:grid-cols-12">
        {/* Ingredients */}
        <div className="journal-card space-y-4 rounded-3xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-border-soft pb-3">
            <h2 className="flex items-center gap-2 font-serif-editorial text-2xl font-semibold text-forest">
              <Utensils className="h-5 w-5 text-olive" />
              <span>Ingredients</span>
            </h2>
            {recipe.ingredients.length > 0 && (
              <span className="text-xs text-charcoal/60">
                {checkedIngredients.size}/{recipe.ingredients.length} ready
              </span>
            )}
          </div>

          {recipe.ingredients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-soft bg-ivory/60 p-6 text-center">
              <p className="font-serif-editorial text-xl text-forest">
                Recipe details coming soon
              </p>
              <p className="mt-1.5 text-xs text-charcoal/65">
                No ingredient quantities have been written down yet.
              </p>
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="no-print mt-4 inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-medium text-cream hover:bg-forest/90"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Recipe</span>
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {recipe.ingredients.map((ing) => {
                const checked = checkedIngredients.has(ing.id);
                return (
                  <li key={ing.id}>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        setCheckedIngredients((prev) => {
                          const next = new Set(prev);
                          if (next.has(ing.id)) next.delete(ing.id);
                          else next.add(ing.id);
                          return next;
                        });
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition",
                        cookingMode ? "text-base" : "text-sm",
                        checked
                          ? "border-sage/50 bg-sage/15 text-charcoal/55 line-through"
                          : "border-border-soft bg-ivory/60 text-charcoal hover:border-sage"
                      )}
                    >
                      {checked ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-charcoal/40" />
                      )}
                      <span>
                        {ing.quantity && (
                          <strong className="font-semibold">
                            {ing.quantity} {ing.unit}{" "}
                          </strong>
                        )}
                        {ing.name}
                      </span>
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Preparation Instructions */}
        <div className="journal-card space-y-4 rounded-3xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border-soft pb-3">
            <h2 className="font-serif-editorial text-2xl font-semibold text-forest">
              Preparation Instructions
            </h2>
            {recipe.steps.length > 0 && (
              <span className="text-xs text-charcoal/60">
                {completedSteps.size}/{recipe.steps.length} completed
              </span>
            )}
          </div>

          {recipe.steps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-soft bg-ivory/60 p-6 text-center">
              <p className="font-serif-editorial text-xl text-forest">
                Recipe details coming soon
              </p>
              <p className="mt-1.5 text-xs text-charcoal/65">
                Add step-by-step instructions whenever you make this dish next.
              </p>
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="no-print mt-4 inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-medium text-cream hover:bg-forest/90"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Recipe</span>
              </button>
            </div>
          ) : (
            <ol className="space-y-3">
              {recipe.steps.map((step) => {
                const done = completedSteps.has(step.id);
                return (
                  <li key={step.id}>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.99 }}
                      onClick={() => {
                        setCompletedSteps((prev) => {
                          const next = new Set(prev);
                          if (next.has(step.id)) next.delete(step.id);
                          else next.add(step.id);
                          return next;
                        });
                      }}
                      className={cn(
                        "flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition",
                        done
                          ? "border-sage/50 bg-sage/15 text-charcoal/55"
                          : "border-border-soft bg-cream text-charcoal hover:border-sage"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition",
                          done
                            ? "bg-forest text-cream"
                            : "bg-beige text-forest"
                        )}
                      >
                        {done ? "✓" : step.stepNumber}
                      </span>
                      <span
                        className={cn(
                          "leading-relaxed",
                          cookingMode ? "text-base sm:text-lg" : "text-sm sm:text-base",
                          done && "line-through"
                        )}
                      >
                        {step.instruction}
                      </span>
                    </motion.button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      {/* Additional Photo Gallery (shows all photos, e.g., both Stir-fry variations) */}
      {!cookingMode && allPhotos.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
            Dish Photographs ({allPhotos.length})
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {allPhotos.map((photo, idx) => (
              <figure
                key={`${photo.url}-${idx}`}
                className="polaroid-frame rounded-2xl p-3"
              >
                <button
                  type="button"
                  onClick={() => setLightboxImage(photo)}
                  className="block w-full cursor-zoom-in overflow-hidden rounded-xl bg-beige/40"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    className="max-h-[420px] w-full object-contain transition duration-300 hover:scale-[1.02]"
                  />
                </button>
                {photo.caption && (
                  <figcaption className="pt-2.5 text-center font-hand text-lg text-charcoal/85">
                    {photo.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Independent Partner Ratings & Reviews */}
      {!cookingMode && (
        <section className="no-print journal-card grid gap-6 rounded-3xl p-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <h2 className="font-serif-editorial text-2xl font-semibold text-forest">
              Our Personal Ratings
            </h2>
            <p className="text-xs text-charcoal/65">
              Each of us can leave our own rating and short review independently.
            </p>
            {recipe.ratings.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border-soft bg-ivory/60 p-4 text-sm text-charcoal/65">
                No ratings saved yet. Be the first to rate this dish!
              </p>
            ) : (
              <div className="space-y-3">
                {recipe.ratings.map((rt) => (
                  <div
                    key={rt.id}
                    className="rounded-2xl border border-border-soft bg-ivory/75 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-sm text-forest">
                        {rt.userName}
                      </strong>
                      <span className="text-sm font-medium text-olive">
                        {"★".repeat(rt.rating)}
                        {"☆".repeat(5 - rt.rating)}
                      </span>
                    </div>
                    {rt.review && (
                      <p className="mt-1.5 text-sm text-charcoal/80">
                        {rt.review}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSaveRating}
            className="space-y-3 rounded-2xl border border-border-soft bg-ivory/60 p-5 lg:col-span-6"
          >
            <h3 className="font-serif-editorial text-xl font-semibold text-forest">
              Your Rating ({user.displayName})
            </h3>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMyRating(n)}
                  aria-label={`Rate ${n} stars`}
                  className={cn(
                    "rounded-full p-1.5 transition",
                    n <= myRating ? "text-forest" : "text-charcoal/30"
                  )}
                >
                  <Star
                    className={cn("h-6 w-6", n <= myRating && "fill-current")}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={myReview}
              onChange={(e) => setMyReview(e.target.value)}
              placeholder="Write a quick note on the taste or memories..."
              className="w-full rounded-2xl border border-border-soft bg-cream px-3.5 py-2 text-sm outline-none focus:border-forest"
            />
            <button
              type="submit"
              disabled={savingRating}
              className="rounded-full bg-forest px-5 py-2 text-xs font-medium text-cream hover:bg-forest/90 disabled:opacity-60"
            >
              {savingRating ? "Saving..." : "Save My Rating"}
            </button>
          </form>
        </section>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-charcoal/90 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photo"
              className="mb-3 self-end rounded-full bg-cream/20 p-2 text-cream hover:bg-cream/30"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption}
              className="max-h-[82vh] max-w-full rounded-2xl border-4 border-cream object-contain shadow-2xl"
            />
            {lightboxImage.caption && (
              <p className="mt-3 font-hand text-2xl text-ivory">
                {lightboxImage.caption}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Log in Food Journal Modal */}
      <Modal
        open={journalOpen}
        onClose={() => setJournalOpen(false)}
        title={`Log "${recipe.name}" in Food Journal`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleLogCooked} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Date Cooked
              </label>
              <input
                type="date"
                required
                value={jDate}
                onChange={(e) => setJDate(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-3 py-2 text-sm outline-none focus:border-forest"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Who Cooked It
              </label>
              <input
                type="text"
                value={jCookedBy}
                onChange={(e) => setJCookedBy(e.target.value)}
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-3 py-2 text-sm outline-none focus:border-forest"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Notes
            </label>
            <textarea
              rows={3}
              value={jNotes}
              onChange={(e) => setJNotes(e.target.value)}
              placeholder="How was it this time?"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setJournalOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingJournal}
              className="rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream"
            >
              {savingJournal ? "Saving..." : "Log Entry"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Recipe?"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-charcoal/80">
            Remove <strong>{recipe.name}</strong> from Our Little Kitchen?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm"
            >
              Keep Recipe
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-full bg-rose-700 px-5 py-2 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Delete Recipe"}
            </button>
          </div>
        </div>
      </Modal>

      <RecipeEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        initialRecipe={recipe}
        defaultChefName={user.displayName}
        onSaved={(updated) => {
          setRecipe(updated);
          showToast("Recipe updated");
        }}
      />

      <CelebrationToast message={toast} />
    </div>
  );
}
