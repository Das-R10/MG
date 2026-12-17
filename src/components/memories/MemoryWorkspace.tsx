"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  List,
  MapPin,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { Memory } from "@/types/journal";
import { MEMORY_TAGS } from "@/lib/constants";
import { MemoryEditorModal } from "@/components/memories/MemoryEditorModal";
import { CelebrationToast } from "@/components/ui/CelebrationToast";
import { cn, formatDisplayDate, toIsoDateString } from "@/lib/utils";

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

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MemoryWorkspace({
  initialMemories,
  defaultMode,
}: {
  initialMemories: Memory[];
  defaultMode: "calendar" | "timeline";
}) {
  const [memories, setMemories] = useState<Memory[]>(initialMemories);
  const [mode, setMode] = useState<"calendar" | "timeline">(defaultMode);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<string>("All");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const initialDate =
    initialMemories[0]?.memoryDate || toIsoDateString(new Date());
  const [initY, initM] = initialDate.split("-").map(Number);
  const [viewYear, setViewYear] = useState(initY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(
    (initM ? initM - 1 : new Date().getMonth())
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (onlyFavorites && !m.isFavorite) return false;
      if (tagFilter !== "All" && !m.tags.includes(tagFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${m.title} ${m.location} ${m.description} ${m.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [memories, onlyFavorites, tagFilter, search]);

  const memoriesByDate = useMemo(() => {
    const map = new Map<string, Memory[]>();
    for (const m of filteredMemories) {
      const list = map.get(m.memoryDate) || [];
      list.push(m);
      map.set(m.memoryDate, list);
    }
    return map;
  }, [filteredMemories]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: { dateStr: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedDayMemories = useMemo(
    () => memoriesByDate.get(selectedDate) || [],
    [memoriesByDate, selectedDate]
  );

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function openCreateForDate(dateStr: string) {
    setSelectedDate(dateStr);
    setEditingMemory(null);
    setEditorOpen(true);
  }

  function handleSaved(saved: Memory, isNew: boolean) {
    setMemories((prev) => {
      const next = isNew
        ? [saved, ...prev]
        : prev.map((item) => (item.id === saved.id ? saved : item));
      return next.sort((a, b) => b.memoryDate.localeCompare(a.memoryDate));
    });
    const [y, m] = saved.memoryDate.split("-").map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setSelectedDate(saved.memoryDate);
    showToast(isNew ? "Memory tucked into our calendar" : "Memory updated");
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/memories/${id}`, { method: "DELETE" });
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== id));
        showToast("Memory removed");
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function toggleFavorite(memory: Memory) {
    const res = await fetch(`/api/memories/${memory.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: !memory.isFavorite }),
    });
    if (res.ok) {
      const data = (await res.json()) as { memory: Memory };
      setMemories((prev) =>
        prev.map((m) => (m.id === memory.id ? data.memory : m))
      );
    }
  }

  const yearOptions = Array.from({ length: 15 }, (_, i) => 2018 + i);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-olive">
            {mode === "calendar" ? "Memory Calendar" : "Our Memories"}
          </p>
          <h1 className="mt-1 font-serif-editorial text-3xl font-semibold text-forest sm:text-4xl">
            {mode === "calendar"
              ? "Every Date Worth Remembering"
              : "Our Scrapbook Timeline"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-charcoal/70">
            Document every outing, quiet evening, trip, and milestone. The five
            starter entries use editable placeholder dates — tap Edit to set
            your real dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-border-soft bg-cream p-1">
            <button
              type="button"
              onClick={() => setMode("calendar")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                mode === "calendar"
                  ? "bg-forest text-cream"
                  : "text-charcoal/70 hover:text-forest"
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("timeline")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                mode === "timeline"
                  ? "bg-forest text-cream"
                  : "text-charcoal/70 hover:text-forest"
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span>Timeline</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateForDate(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-medium text-cream shadow-sm transition hover:bg-forest/90 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add Memory</span>
          </button>
        </div>
      </div>

      {/* Search & Tag Filters */}
      <div className="journal-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search memories by title, place, or story..."
            className="w-full rounded-full border border-border-soft bg-ivory/70 py-2 pl-10 pr-4 text-sm text-charcoal outline-none focus:border-forest"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="rounded-full border border-border-soft bg-ivory/80 px-3.5 py-2 text-xs font-medium text-charcoal outline-none focus:border-forest"
          >
            <option value="All">All tags</option>
            {MEMORY_TAGS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition",
              onlyFavorites
                ? "border-forest bg-forest text-cream"
                : "border-border-soft bg-ivory/80 text-charcoal/75 hover:border-sage"
            )}
          >
            <Star className={cn("h-3.5 w-3.5", onlyFavorites && "fill-current")} />
            <span>Favourites</span>
          </button>
        </div>
      </div>

      {/* Interactive Monthly Calendar View */}
      {mode === "calendar" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Calendar Grid */}
          <div className="journal-card rounded-3xl p-4 sm:p-6 lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select month"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="rounded-full border border-border-soft bg-ivory px-3.5 py-1.5 font-serif-editorial text-lg font-semibold text-forest outline-none focus:border-forest"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select year"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="rounded-full border border-border-soft bg-ivory px-3.5 py-1.5 font-serif-editorial text-lg font-semibold text-forest outline-none focus:border-forest"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date();
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                    setSelectedDate(toIsoDateString(today));
                  }}
                  className="rounded-full border border-border-soft bg-ivory px-3 py-1.5 text-xs font-medium text-charcoal/80 hover:bg-beige"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="rounded-full border border-border-soft bg-ivory p-1.5 text-forest hover:bg-beige"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="rounded-full border border-border-soft bg-ivory p-1.5 text-forest hover:bg-beige"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wider text-olive">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar Cells */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateStr || !cell.dayNum) {
                  return <div key={`empty-${idx}`} className="aspect-square" />;
                }
                const dayMems = memoriesByDate.get(cell.dateStr) || [];
                const hasMemories = dayMems.length > 0;
                const isSelected = selectedDate === cell.dateStr;

                return (
                  <motion.button
                    key={cell.dateStr}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    className={cn(
                      "relative flex aspect-square flex-col items-center justify-center rounded-2xl border text-sm transition",
                      isSelected
                        ? "border-forest bg-forest text-cream shadow-sm"
                        : hasMemories
                          ? "border-sage bg-sage/20 font-medium text-forest hover:bg-sage/30"
                          : "border-border-soft/70 bg-ivory/60 text-charcoal/80 hover:border-sage hover:bg-beige/50"
                    )}
                  >
                    <span>{cell.dayNum}</span>
                    {hasMemories && (
                      <span
                        className={cn(
                          "mt-1 flex items-center gap-0.5",
                          isSelected ? "text-cream" : "text-forest"
                        )}
                      >
                        {dayMems.slice(0, 3).map((m) => (
                          <span
                            key={m.id}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              isSelected ? "bg-ivory" : "bg-forest"
                            )}
                          />
                        ))}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Selected Date Scrapbook Panel */}
          <div className="space-y-4 lg:col-span-5">
            <div className="journal-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-olive">
                    Selected Date
                  </span>
                  <h2 className="font-serif-editorial text-2xl font-semibold text-forest">
                    {formatDisplayDate(selectedDate)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateForDate(selectedDate)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5 text-xs font-medium text-cream hover:bg-forest/90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add on this date</span>
                </button>
              </div>

              {selectedDayMemories.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-serif-editorial text-xl text-forest">
                    An unwritten page
                  </p>
                  <p className="mt-1.5 text-sm text-charcoal/65">
                    No memory saved on this date yet. Add one whenever you&apos;d
                    like to remember it.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateForDate(selectedDate)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-ivory px-4 py-2 text-xs font-medium text-forest hover:border-sage"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Write a memory</span>
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-5">
                  {selectedDayMemories.map((m) => (
                    <ScrapbookMemoryCard
                      key={m.id}
                      memory={m}
                      onEdit={() => {
                        setEditingMemory(m);
                        setEditorOpen(true);
                      }}
                      onDelete={() => handleDelete(m.id)}
                      onToggleFavorite={() => toggleFavorite(m)}
                      deleting={deletingId === m.id}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chronological Timeline View */}
      {mode === "timeline" && (
        <div className="space-y-6">
          {filteredMemories.length === 0 ? (
            <div className="journal-card rounded-3xl p-12 text-center">
              <p className="font-serif-editorial text-2xl text-forest">
                No matching memories
              </p>
              <p className="mt-2 text-sm text-charcoal/70">
                Try clearing your filters or add a new memory.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {filteredMemories.map((m, idx) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  className="journal-card rounded-3xl p-5 sm:p-6"
                >
                  <ScrapbookMemoryCard
                    memory={m}
                    onEdit={() => {
                      setEditingMemory(m);
                      setEditorOpen(true);
                    }}
                    onDelete={() => handleDelete(m.id)}
                    onToggleFavorite={() => toggleFavorite(m)}
                    deleting={deletingId === m.id}
                  />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      <MemoryEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        initialMemory={editingMemory}
        defaultDate={selectedDate}
        onSaved={handleSaved}
      />

      <CelebrationToast message={toast} />
    </div>
  );
}

function ScrapbookMemoryCard({
  memory,
  onEdit,
  onDelete,
  onToggleFavorite,
  deleting,
}: {
  memory: Memory;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  deleting: boolean;
}) {
  return (
    <article className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-olive">
            <span>{formatDisplayDate(memory.memoryDate)}</span>
            {memory.isPlaceholderDate && (
              <span className="rounded-full bg-beige px-2 py-0.5 text-[10px] font-medium text-charcoal/75">
                Placeholder date · tap Edit
              </span>
            )}
            {memory.location && (
              <span className="inline-flex items-center gap-1">
                · <MapPin className="h-3 w-3" /> {memory.location}
              </span>
            )}
          </div>
          <h3 className="mt-1 font-serif-editorial text-2xl font-semibold text-forest">
            {memory.title}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label="Toggle favourite"
            className={cn(
              "rounded-full border p-2 transition",
              memory.isFavorite
                ? "border-forest bg-forest text-cream"
                : "border-border-soft bg-ivory text-charcoal/60 hover:text-forest"
            )}
          >
            <Star
              className={cn("h-3.5 w-3.5", memory.isFavorite && "fill-current")}
            />
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label="Edit memory"
            className="rounded-full border border-border-soft bg-ivory p-2 text-charcoal/70 transition hover:border-sage hover:text-forest"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            aria-label="Delete memory"
            className="rounded-full border border-border-soft bg-ivory p-2 text-charcoal/70 transition hover:border-rose-300 hover:text-rose-800 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {memory.photos.length > 0 && (
        <div
          className={cn(
            "grid gap-3",
            memory.photos.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
          )}
        >
          {memory.photos.map((photo, idx) => (
            <figure
              key={photo.id}
              className={cn(
                "polaroid-frame rounded-2xl p-2.5 transition duration-300 hover:rotate-0",
                idx % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.6deg]"
              )}
            >
              <div className="overflow-hidden rounded-xl bg-beige/40">
                <img
                  src={photo.url}
                  alt={photo.caption || memory.title}
                  className="max-h-[420px] w-full object-contain"
                />
              </div>
              {photo.caption && (
                <figcaption className="pt-2 text-center font-hand text-lg text-charcoal/85">
                  {photo.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      {memory.description && (
        <p className="text-sm leading-relaxed text-charcoal/80">
          {memory.description}
        </p>
      )}

      {memory.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {memory.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-border-soft bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-forest"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
