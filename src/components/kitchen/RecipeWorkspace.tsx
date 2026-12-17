"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChefHat,
  Circle,
  Clock,
  Edit3,
  Flame,
  Images,
  ListChecks,
  Plus,
  Repeat,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import type {
  AuthUser,
  CookingJournalEntry,
  Recipe,
  RecipeBucketItem,
} from "@/types/journal";
import { RECIPE_CATEGORIES } from "@/lib/constants";
import { BotanicalSprig } from "@/components/ui/BotanicalAccent";
import { Modal } from "@/components/ui/Modal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import { RecipeEditorModal } from "@/components/kitchen/RecipeEditorModal";
import { cn, formatDisplayDate } from "@/lib/utils";

export function RecipeWorkspace({
  user,
  initialRecipes,
  initialJournal,
  initialBucketList,
}: {
  user: AuthUser;
  initialRecipes: Recipe[];
  initialJournal: CookingJournalEntry[];
  initialBucketList: RecipeBucketItem[];
}) {
  const [recipes, setRecipes] = useState<Recipe[]>(initialRecipes);
  const [journal, setJournal] = useState<CookingJournalEntry[]>(initialJournal);
  const [bucketList, setBucketList] =
    useState<RecipeBucketItem[]>(initialBucketList);

  const [activeTab, setActiveTab] = useState<"recipes" | "journal" | "bucket">(
    "recipes"
  );
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyCookAgain, setOnlyCookAgain] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [pickedRecipe, setPickedRecipe] = useState<Recipe | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Food Journal modal state
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [jRecipeId, setJRecipeId] = useState<string>("");
  const [jDishTitle, setJDishTitle] = useState("");
  const [jDate, setJDate] = useState(new Date().toISOString().slice(0, 10));
  const [jCookedBy, setJCookedBy] = useState(user.displayName);
  const [jRating, setJRating] = useState(5);
  const [jNotes, setJNotes] = useState("");
  const [savingJournal, setSavingJournal] = useState(false);

  // Bucket list modal state
  const [bucketModalOpen, setBucketModalOpen] = useState(false);
  const [editingBucket, setEditingBucket] = useState<RecipeBucketItem | null>(
    null
  );
  const [bTitle, setBTitle] = useState("");
  const [bDescription, setBDescription] = useState("");
  const [savingBucket, setSavingBucket] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  // Hero featured recipe: Pomfret Fish Roast (or first available recipe)
  const heroRecipe = useMemo(() => {
    return (
      recipes.find((r) => r.name.toLowerCase().includes("pomfret")) ||
      recipes.find((r) => r.isFavorite) ||
      recipes[0] ||
      null
    );
  }, [recipes]);

  const favoriteRecipes = useMemo(
    () => recipes.filter((r) => r.isFavorite),
    [recipes]
  );

  const recentlyAddedRecipes = useMemo(() => recipes.slice(0, 4), [recipes]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (onlyFavorites && !r.isFavorite) return false;
      if (onlyCookAgain && !r.cookAgain) return false;
      if (
        categoryFilter !== "All" &&
        r.category !== categoryFilter &&
        !r.tags.includes(categoryFilter)
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.name} ${r.description} ${r.cuisine} ${r.category} ${r.tags.join(" ")} ${r.personalNotes} ${r.ingredients.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recipes, onlyFavorites, onlyCookAgain, categoryFilter, search]);

  function handleRecipeSaved(saved: Recipe, isNew: boolean) {
    setRecipes((prev) =>
      isNew ? [saved, ...prev] : prev.map((r) => (r.id === saved.id ? saved : r))
    );
    showToast(
      isNew
        ? "Saved to Our Little Kitchen"
        : "Recipe updated in Our Little Kitchen"
    );
  }

  async function toggleFavorite(recipe: Recipe) {
    const res = await fetch(`/api/recipes/${recipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: !recipe.isFavorite }),
    });
    if (res.ok) {
      const data = (await res.json()) as { recipe: Recipe };
      setRecipes((prev) =>
        prev.map((r) => (r.id === recipe.id ? data.recipe : r))
      );
    }
  }

  async function toggleCookAgain(recipe: Recipe) {
    const res = await fetch(`/api/recipes/${recipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cookAgain: !recipe.cookAgain }),
    });
    if (res.ok) {
      const data = (await res.json()) as { recipe: Recipe };
      setRecipes((prev) =>
        prev.map((r) => (r.id === recipe.id ? data.recipe : r))
      );
      showToast(
        data.recipe.cookAgain ? "Marked as Cook Again" : "Removed Cook Again tag"
      );
    }
  }

  async function confirmDeleteRecipe() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/recipes/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRecipes((prev) => prev.filter((r) => r.id !== deleteTarget.id));
        setDeleteTarget(null);
        showToast("Recipe removed");
      }
    } finally {
      setDeleting(false);
    }
  }

  function pickRandomRecipe() {
    if (recipes.length === 0) return;
    const pool =
      recipes.length > 1 && pickedRecipe
        ? recipes.filter((r) => r.id !== pickedRecipe.id)
        : recipes;
    setPickedRecipe(pool[Math.floor(Math.random() * pool.length)]);
  }

  async function handleSaveJournal(e: React.FormEvent) {
    e.preventDefault();
    const linked = recipes.find((r) => r.id === jRecipeId) || null;
    const title = linked ? linked.name : jDishTitle.trim();
    if (!title || !jDate) return;
    setSavingJournal(true);
    try {
      const res = await fetch("/api/cooking-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: linked ? linked.id : null,
          recipeTitle: title,
          cookedDate: jDate,
          cookedBy: jCookedBy.trim() || user.displayName,
          photoPath: linked?.coverPhotoPath || null,
          rating: jRating,
          notes: jNotes.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { entry: CookingJournalEntry };
        setJournal((prev) =>
          [data.entry, ...prev].sort((a, b) =>
            b.cookedDate.localeCompare(a.cookedDate)
          )
        );
        setJournalModalOpen(false);
        setJNotes("");
        showToast("Logged in Our Food Journal");
      }
    } finally {
      setSavingJournal(false);
    }
  }

  async function handleDeleteJournal(id: string) {
    const res = await fetch(`/api/cooking-journal/${id}`, { method: "DELETE" });
    if (res.ok) {
      setJournal((prev) => prev.filter((e) => e.id !== id));
      showToast("Journal entry removed");
    }
  }

  async function handleSaveBucket(e: React.FormEvent) {
    e.preventDefault();
    if (!bTitle.trim()) return;
    setSavingBucket(true);
    try {
      const res = await fetch(
        editingBucket
          ? `/api/recipe-bucket/${editingBucket.id}`
          : "/api/recipe-bucket",
        {
          method: editingBucket ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: bTitle.trim(),
            description: bDescription.trim(),
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { item: RecipeBucketItem };
        if (editingBucket) {
          setBucketList((prev) =>
            prev.map((i) => (i.id === data.item.id ? data.item : i))
          );
          showToast("Bucket list item updated");
        } else {
          setBucketList((prev) => [data.item, ...prev]);
          showToast("Added to Cooking Bucket List");
        }
        setBucketModalOpen(false);
      }
    } finally {
      setSavingBucket(false);
    }
  }

  async function toggleBucketItem(item: RecipeBucketItem) {
    const res = await fetch(`/api/recipe-bucket/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !item.completed }),
    });
    if (res.ok) {
      const data = (await res.json()) as { item: RecipeBucketItem };
      setBucketList((prev) =>
        prev.map((i) => (i.id === item.id ? data.item : i))
      );
    }
  }

  async function deleteBucketItem(id: string) {
    const res = await fetch(`/api/recipe-bucket/${id}`, { method: "DELETE" });
    if (res.ok) {
      setBucketList((prev) => prev.filter((i) => i.id !== id));
      showToast("Removed from Cooking Bucket List");
    }
  }

  const dishesCookedCount = useMemo(() => {
    const pastCount = recipes.filter((r) => r.isPastCollection).length;
    return Math.max(pastCount, journal.length);
  }, [recipes, journal.length]);

  const recentlyCookedLabel =
    journal[0]?.recipeTitle ||
    recipes.find((r) => r.cookedDate)?.name ||
    heroRecipe?.name ||
    "—";

  return (
    <div className="space-y-12">
      {/* Cookbook Editorial Hero featuring Pomfret Fish Roast */}
      <section className="relative overflow-hidden rounded-[2rem] border border-border-soft bg-gradient-to-br from-beige/80 via-ivory to-cream px-5 py-8 shadow-sm sm:px-10 sm:py-12">
        <BotanicalSprig
          variant="sage"
          className="pointer-events-none -right-3 -top-2 w-24 opacity-30 sm:right-4"
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-sage/60 bg-cream px-3.5 py-1 text-xs font-medium text-forest">
              <UtensilsCrossed className="h-3.5 w-3.5 text-olive" />
              <span>Shared Digital Cookbook</span>
            </div>

            <h1 className="font-serif-editorial text-4xl font-semibold leading-tight text-forest sm:text-5xl">
              Our Little Kitchen
            </h1>

            <p className="max-w-xl font-serif-editorial text-xl italic leading-relaxed text-olive sm:text-2xl">
              A collection of things you&apos;ve cooked, things we&apos;ll cook
              together, and flavours we&apos;ll remember.
            </p>

            {/* Recipe Collection Statistics */}
            <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
              <div className="rounded-2xl border border-border-soft bg-cream/90 px-3.5 py-2.5">
                <span className="block text-[11px] uppercase tracking-wider text-olive">
                  Total Recipes
                </span>
                <span className="font-serif-editorial text-2xl font-semibold text-forest">
                  {recipes.length}
                </span>
              </div>
              <div className="rounded-2xl border border-border-soft bg-cream/90 px-3.5 py-2.5">
                <span className="block text-[11px] uppercase tracking-wider text-olive">
                  Dishes Cooked
                </span>
                <span className="font-serif-editorial text-2xl font-semibold text-forest">
                  {dishesCookedCount}
                </span>
              </div>
              <div className="rounded-2xl border border-border-soft bg-cream/90 px-3.5 py-2.5">
                <span className="block text-[11px] uppercase tracking-wider text-olive">
                  Favourites
                </span>
                <span className="font-serif-editorial text-2xl font-semibold text-forest">
                  {favoriteRecipes.length}
                </span>
              </div>
              <div className="rounded-2xl border border-border-soft bg-cream/90 px-3.5 py-2.5">
                <span className="block text-[11px] uppercase tracking-wider text-olive">
                  Recently Cooked
                </span>
                <span className="block truncate font-serif-editorial text-lg font-semibold text-forest">
                  {recentlyCookedLabel}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingRecipe(null);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-medium text-cream shadow-sm transition hover:bg-forest/90"
              >
                <Plus className="h-4 w-4" />
                <span>Add Recipe</span>
              </button>

              <button
                type="button"
                onClick={pickRandomRecipe}
                disabled={recipes.length === 0}
                className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-cream px-4 py-2.5 text-sm font-medium text-forest transition hover:border-sage hover:bg-beige/60 disabled:opacity-50"
              >
                <Shuffle className="h-4 w-4 text-olive" />
                <span>Pick a Dish For Us</span>
              </button>
            </div>
          </div>

          {/* Featured Dish Hero Frame: Pomfret Fish Roast */}
          {heroRecipe && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mx-auto w-full max-w-sm lg:col-span-5"
            >
              <Link
                href={`/kitchen/${heroRecipe.id}`}
                className="polaroid-frame group block rounded-2xl p-3 transition duration-300 hover:-translate-y-1"
              >
                <div className="relative overflow-hidden rounded-xl bg-beige/40">
                  {heroRecipe.coverPhotoUrl && (
                    <img
                      src={heroRecipe.coverPhotoUrl}
                      alt={heroRecipe.name}
                      className="aspect-[1061/1400] w-full object-contain transition duration-500 group-hover:scale-[1.02]"
                    />
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-cream/95 px-3 py-1 text-[11px] font-medium text-forest shadow-xs">
                    Featured Dish
                  </span>
                </div>
                <div className="pt-3 text-center">
                  <h2 className="font-serif-editorial text-2xl font-semibold text-forest group-hover:underline">
                    {heroRecipe.name}
                  </h2>
                  <p className="mt-0.5 font-hand text-lg text-olive">
                    {heroRecipe.category} · From her kitchen
                  </p>
                </div>
              </Link>
            </motion.div>
          )}
        </div>
      </section>

      {/* Section Switcher: Cookbook / Food Journal / Cooking Bucket List */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("recipes")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
              activeTab === "recipes"
                ? "bg-forest text-cream"
                : "border border-border-soft bg-cream text-charcoal/80 hover:border-sage"
            )}
          >
            <BookOpen className="h-4 w-4" />
            <span>Recipe Collection ({recipes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("journal")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
              activeTab === "journal"
                ? "bg-forest text-cream"
                : "border border-border-soft bg-cream text-charcoal/80 hover:border-sage"
            )}
          >
            <Calendar className="h-4 w-4" />
            <span>Our Food Journal ({journal.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bucket")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
              activeTab === "bucket"
                ? "bg-forest text-cream"
                : "border border-border-soft bg-cream text-charcoal/80 hover:border-sage"
            )}
          >
            <ListChecks className="h-4 w-4" />
            <span>Cooking Bucket List ({bucketList.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: RECIPE COLLECTION */}
      {activeTab === "recipes" && (
        <div className="space-y-10">
          {/* Search & Category / Tag Filters */}
          <div className="journal-card space-y-3 rounded-2xl p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes, ingredients, cuisines, or notes..."
                  className="w-full rounded-full border border-border-soft bg-ivory/70 py-2 pl-10 pr-4 text-sm outline-none focus:border-forest"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition",
                    onlyFavorites
                      ? "border-forest bg-forest text-cream"
                      : "border-border-soft bg-ivory text-charcoal/75 hover:border-sage"
                  )}
                >
                  <Star
                    className={cn("h-3.5 w-3.5", onlyFavorites && "fill-current")}
                  />
                  <span>Favourites</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyCookAgain((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition",
                    onlyCookAgain
                      ? "border-forest bg-forest text-cream"
                      : "border-border-soft bg-ivory text-charcoal/75 hover:border-sage"
                  )}
                >
                  <Repeat className="h-3.5 w-3.5" />
                  <span>Cook Again</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {["All", ...RECIPE_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition",
                    categoryFilter === cat
                      ? "border-forest bg-forest text-cream"
                      : "border-border-soft bg-ivory/75 text-charcoal/75 hover:border-sage"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Polaroid-Inspired Recipe Cards Grid */}
          {filteredRecipes.length === 0 ? (
            <div className="journal-card rounded-3xl p-12 text-center">
              <p className="font-serif-editorial text-2xl text-forest">
                No recipes match this filter
              </p>
              <p className="mt-2 text-sm text-charcoal/70">
                Try clearing your filters or add a new recipe to Our Little
                Kitchen.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRecipes.map((recipe, idx) => (
                <motion.article
                  key={recipe.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className="polaroid-frame group flex flex-col overflow-hidden rounded-2xl p-3 transition duration-300 hover:-translate-y-1"
                >
                  <Link
                    href={`/kitchen/${recipe.id}`}
                    className="relative block overflow-hidden rounded-xl bg-beige/40"
                  >
                    {recipe.coverPhotoUrl ? (
                      <img
                        src={recipe.coverPhotoUrl}
                        alt={recipe.name}
                        className="aspect-[3/4] w-full object-contain transition duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex aspect-[3/4] w-full flex-col items-center justify-center bg-gradient-to-br from-ivory via-beige/60 to-sage/20 p-6 text-center">
                        <BotanicalSprig
                          variant="sage"
                          className="h-20 w-20 opacity-60"
                        />
                        <span className="mt-2 font-hand text-xl text-olive">
                          {recipe.cuisine || recipe.category}
                        </span>
                      </div>
                    )}

                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-cream/95 px-2.5 py-0.5 text-[11px] font-medium text-forest shadow-xs">
                        {recipe.category}
                      </span>
                      {recipe.images.length > 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-forest/90 px-2.5 py-0.5 text-[11px] font-medium text-cream shadow-xs">
                          <Images className="h-3 w-3" />
                          {recipe.images.length}
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col justify-between pt-3.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/kitchen/${recipe.id}`}
                          className="text-left"
                        >
                          <h3 className="font-serif-editorial text-2xl font-semibold text-forest group-hover:underline">
                            {recipe.name}
                          </h3>
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(recipe)}
                          aria-label="Toggle favourite recipe"
                          className={cn(
                            "shrink-0 rounded-full p-1.5 transition",
                            recipe.isFavorite
                              ? "text-forest"
                              : "text-charcoal/40 hover:text-forest"
                          )}
                        >
                          <Star
                            className={cn(
                              "h-4 w-4",
                              recipe.isFavorite && "fill-current"
                            )}
                          />
                        </button>
                      </div>

                      {recipe.description && (
                        <p className="mt-1.5 line-clamp-2 text-sm text-charcoal/75">
                          {recipe.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-charcoal/65">
                        {recipe.isPastCollection && (
                          <span className="rounded-full bg-beige px-2.5 py-0.5 font-medium text-forest">
                            Her past dish
                          </span>
                        )}
                        {recipe.cookAgain && (
                          <span className="rounded-full bg-sage/25 px-2.5 py-0.5 font-medium text-forest">
                            Cook again
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {recipe.prepTimeMinutes + recipe.cookTimeMinutes}m
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ChefHat className="h-3 w-3" />
                          {recipe.difficulty}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border-soft pt-3">
                      <Link
                        href={`/kitchen/${recipe.id}`}
                        className="text-xs font-semibold text-forest hover:underline"
                      >
                        Open Recipe →
                      </Link>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleCookAgain(recipe)}
                          aria-label="Toggle Cook Again"
                          title="Mark as Cook Again"
                          className={cn(
                            "rounded-full p-1.5 transition",
                            recipe.cookAgain
                              ? "bg-sage/30 text-forest"
                              : "text-charcoal/55 hover:bg-beige"
                          )}
                        >
                          <Repeat className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecipe(recipe);
                            setEditorOpen(true);
                          }}
                          aria-label="Edit recipe"
                          className="rounded-full p-1.5 text-charcoal/65 hover:bg-beige hover:text-forest"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(recipe)}
                          aria-label="Delete recipe"
                          className="rounded-full p-1.5 text-charcoal/65 hover:bg-rose-50 hover:text-rose-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}

          {/* Favourite & Recently Added Highlights */}
          {recipes.length > 0 && (
            <div className="grid gap-6 border-t border-border-soft pt-8 md:grid-cols-2">
              <div className="journal-card rounded-3xl p-5 sm:p-6">
                <h3 className="flex items-center gap-2 font-serif-editorial text-2xl font-semibold text-forest">
                  <Star className="h-4 w-4 fill-current text-olive" />
                  <span>Favourite Dishes</span>
                </h3>
                <div className="mt-4 space-y-2.5">
                  {favoriteRecipes.length === 0 ? (
                    <p className="text-sm text-charcoal/65">
                      Star any recipe to keep it in your favourites list.
                    </p>
                  ) : (
                    favoriteRecipes.slice(0, 5).map((r) => (
                      <Link
                        key={r.id}
                        href={`/kitchen/${r.id}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border-soft bg-ivory/70 px-3.5 py-2.5 transition hover:border-sage"
                      >
                        <span className="font-medium text-forest">{r.name}</span>
                        <span className="text-xs text-olive">{r.category}</span>
                      </Link>
                    ))
                  )}
                </div>
              </div>

              <div className="journal-card rounded-3xl p-5 sm:p-6">
                <h3 className="flex items-center gap-2 font-serif-editorial text-2xl font-semibold text-forest">
                  <Flame className="h-4 w-4 text-olive" />
                  <span>Recently Added</span>
                </h3>
                <div className="mt-4 space-y-2.5">
                  {recentlyAddedRecipes.map((r) => (
                    <Link
                      key={r.id}
                      href={`/kitchen/${r.id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border-soft bg-ivory/70 px-3.5 py-2.5 transition hover:border-sage"
                    >
                      <span className="font-medium text-forest">{r.name}</span>
                      <span className="text-xs text-charcoal/60">
                        {r.cuisine || r.category}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OUR FOOD JOURNAL */}
      {activeTab === "journal" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
                Our Food Journal
              </h2>
              <p className="text-sm text-charcoal/70">
                A timeline of dishes cooked together or by either of us.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setJRecipeId(recipes[0]?.id || "");
                setJDishTitle("");
                setJournalModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-medium text-cream hover:bg-forest/90 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Log a Dish</span>
            </button>
          </div>

          {journal.length === 0 ? (
            <div className="journal-card rounded-3xl p-10 text-center">
              <p className="font-serif-editorial text-2xl text-forest">
                No food journal entries yet
              </p>
              <p className="mt-1.5 text-sm text-charcoal/70">
                Log your next shared dinner or past favourite above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {journal.map((entry) => (
                <div
                  key={entry.id}
                  className="journal-card flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center"
                >
                  {entry.photoUrl && (
                    <img
                      src={entry.photoUrl}
                      alt={entry.recipeTitle}
                      className="h-28 w-24 shrink-0 rounded-xl border border-border-soft bg-beige/40 object-contain"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-olive">
                      <span>{formatDisplayDate(entry.cookedDate)}</span>
                      {entry.cookedBy && <span>· Cooked by {entry.cookedBy}</span>}
                      {entry.rating && (
                        <span className="inline-flex items-center gap-0.5 text-forest">
                          · {entry.rating}/5 ★
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif-editorial text-2xl font-semibold text-forest">
                      {entry.recipeId ? (
                        <Link
                          href={`/kitchen/${entry.recipeId}`}
                          className="hover:underline"
                        >
                          {entry.recipeTitle}
                        </Link>
                      ) : (
                        entry.recipeTitle
                      )}
                    </h3>
                    {entry.notes && (
                      <p className="text-sm text-charcoal/80">{entry.notes}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteJournal(entry.id)}
                    aria-label="Delete food journal entry"
                    className="self-start rounded-full p-2 text-charcoal/55 hover:bg-rose-50 hover:text-rose-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OUR COOKING BUCKET LIST */}
      {activeTab === "bucket" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif-editorial text-2xl font-semibold text-forest sm:text-3xl">
                Our Cooking Bucket List
              </h2>
              <p className="text-sm text-charcoal/70">
                Dishes and kitchen adventures we want to try together.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingBucket(null);
                setBTitle("");
                setBDescription("");
                setBucketModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-medium text-cream hover:bg-forest/90 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Dish Idea</span>
            </button>
          </div>

          {bucketList.length === 0 ? (
            <div className="journal-card rounded-3xl p-10 text-center">
              <p className="font-serif-editorial text-2xl text-forest">
                Bucket list is empty
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {bucketList.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "journal-card flex items-start justify-between gap-3 rounded-2xl p-5 transition",
                    item.completed && "bg-sage/10 opacity-80"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleBucketItem(item)}
                    className="flex flex-1 items-start gap-3 text-left"
                  >
                    {item.completed ? (
                      <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-forest" />
                    ) : (
                      <Circle className="mt-1 h-5 w-5 shrink-0 text-charcoal/40" />
                    )}
                    <div>
                      <h3
                        className={cn(
                          "font-serif-editorial text-xl font-semibold text-forest",
                          item.completed && "line-through"
                        )}
                      >
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="mt-1 text-sm text-charcoal/75">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBucket(item);
                        setBTitle(item.title);
                        setBDescription(item.description);
                        setBucketModalOpen(true);
                      }}
                      aria-label="Edit bucket list item"
                      className="rounded-full p-1.5 text-charcoal/60 hover:bg-beige hover:text-forest"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBucketItem(item.id)}
                      aria-label="Delete bucket list item"
                      className="rounded-full p-1.5 text-charcoal/60 hover:bg-rose-50 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Random Recipe Picker Modal */}
      <Modal
        open={Boolean(pickedRecipe)}
        onClose={() => setPickedRecipe(null)}
        title="Tonights Kitchen Pick"
        maxWidth="max-w-md"
      >
        {pickedRecipe && (
          <div className="space-y-4 text-center">
            {pickedRecipe.coverPhotoUrl && (
              <img
                src={pickedRecipe.coverPhotoUrl}
                alt={pickedRecipe.name}
                className="mx-auto max-h-64 rounded-2xl border border-border-soft object-contain"
              />
            )}
            <span className="inline-block rounded-full bg-beige px-3 py-1 text-xs font-medium text-forest">
              {pickedRecipe.category}
            </span>
            <h3 className="font-serif-editorial text-3xl font-semibold text-forest">
              {pickedRecipe.name}
            </h3>
            {pickedRecipe.description && (
              <p className="text-sm text-charcoal/75">
                {pickedRecipe.description}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={pickRandomRecipe}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-ivory px-4 py-2 text-xs font-medium text-forest hover:bg-beige"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Pick Another</span>
              </button>
              <Link
                href={`/kitchen/${pickedRecipe.id}`}
                className="rounded-full bg-forest px-5 py-2 text-xs font-medium text-cream hover:bg-forest/90"
              >
                Open Recipe
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Recipe?"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-charcoal/80">
              Are you sure you want to remove{" "}
              <strong>{deleteTarget.name}</strong> from Our Little Kitchen? This
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-border-soft px-4 py-2 text-sm text-charcoal/75 hover:bg-beige"
              >
                Keep Recipe
              </button>
              <button
                type="button"
                onClick={confirmDeleteRecipe}
                disabled={deleting}
                className="rounded-full bg-rose-700 px-5 py-2 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete Recipe"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Log Food Journal Modal */}
      <Modal
        open={journalModalOpen}
        onClose={() => setJournalModalOpen(false)}
        title="Log a Dish in Our Food Journal"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveJournal} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Choose Recipe (optional)
            </label>
            <select
              value={jRecipeId}
              onChange={(e) => setJRecipeId(e.target.value)}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            >
              <option value="">Custom dish name...</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          {!jRecipeId && (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Dish Title
              </label>
              <input
                type="text"
                required
                value={jDishTitle}
                onChange={(e) => setJDishTitle(e.target.value)}
                placeholder="What did we make?"
                className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
                Date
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
              Rating (1–5)
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={jRating}
              onChange={(e) => setJRating(Number(e.target.value))}
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2 text-sm outline-none focus:border-forest"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Notes
            </label>
            <textarea
              rows={3}
              value={jNotes}
              onChange={(e) => setJNotes(e.target.value)}
              placeholder="How did it turn out?"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setJournalModalOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingJournal}
              className="rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream"
            >
              {savingJournal ? "Saving..." : "Save Entry"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bucket List Modal */}
      <Modal
        open={bucketModalOpen}
        onClose={() => setBucketModalOpen(false)}
        title={
          editingBucket ? "Edit Cooking Bucket Item" : "Add to Cooking Bucket List"
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveBucket} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Dish or Idea
            </label>
            <input
              type="text"
              required
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="e.g., Homemade dumplings from scratch"
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-charcoal/70">
              Notes (optional)
            </label>
            <textarea
              rows={3}
              value={bDescription}
              onChange={(e) => setBDescription(e.target.value)}
              placeholder="Ideas or ingredients to remember..."
              className="w-full rounded-2xl border border-border-soft bg-ivory/60 px-4 py-2.5 text-sm outline-none focus:border-forest"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBucketModalOpen(false)}
              className="rounded-full border border-border-soft px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBucket}
              className="rounded-full bg-forest px-5 py-2 text-sm font-medium text-cream"
            >
              {savingBucket ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      <RecipeEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        initialRecipe={editingRecipe}
        defaultChefName={user.displayName}
        onSaved={handleRecipeSaved}
      />

      <CelebrationToast message={toast} />
    </div>
  );
}
