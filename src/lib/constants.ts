import type { NoteCategory, RecipeCategory, RecipeDifficulty } from "@/types/journal";

export const MEMORY_TAGS = [
  "Date",
  "Travel",
  "Celebration",
  "Food",
  "Special Day",
  "Everyday",
  "Festival",
  "Evening Out",
] as const;

export const GALLERY_CATEGORIES = [
  "All",
  "Festival",
  "Everyday",
  "Traditional",
  "Evening Out",
  "Close Moments",
  "Date",
  "Travel",
] as const;

export const RECIPE_CATEGORIES: RecipeCategory[] = [
  "Bengali Specialities",
  "Indian Cuisine",
  "Chinese & Indo-Chinese",
  "Pasta & Italian",
  "Seafood",
  "Chicken",
  "Baking & Desserts",
  "Breakfast",
  "Snacks",
  "Drinks",
  "Experimental Recipes",
  "Our Future Recipes",
];

export const RECIPE_DIFFICULTIES: RecipeDifficulty[] = ["Easy", "Medium", "Project"];

export const NOTE_CATEGORIES: {
  id: NoteCategory;
  label: string;
  shortLabel: string;
  description: string;
  hasChecklist?: boolean;
}[] = [
    {
      id: "reasons_love",
      label: "Reasons Why I Love You",
      shortLabel: "Reasons",
      description: "Small truths tucked away for whenever you need a reminder.",
    },
    {
      id: "love_note",
      label: "Little Love Notes",
      shortLabel: "Love Notes",
      description: "Unfiltered notes left for each other across ordinary days.",
    },
    {
      id: "reminder",
      label: "Gentle Reminders",
      shortLabel: "Reminders",
      description: "Things to keep close on busy or heavy days.",
    },
    {
      id: "together",
      label: "Things We Want To Do Together",
      shortLabel: "Together",
      description: "Quiet afternoons, slow mornings, and shared rituals.",
      hasChecklist: true,
    },
    {
      id: "places",
      label: "Places We Want To Visit",
      shortLabel: "Places",
      description: "Corners of the world we want to see side by side.",
      hasChecklist: true,
    },
    {
      id: "date_idea",
      label: "Future Date Ideas",
      shortLabel: "Date Ideas",
      description: "Next outings waiting for a free evening.",
      hasChecklist: true,
    },
    {
      id: "bucket_list",
      label: "Our Bucket List",
      shortLabel: "Bucket List",
      description: "Big and small milestones we are dreaming toward.",
      hasChecklist: true,
    },
  ];

export const DEFAULT_LETTER_CONTENT = `Hey, my love.

I know things haven't been perfect, and I know I haven't always got everything right.

I'm genuinely sorry for the moments when I hurt you. You deserve to feel loved, valued and understood.

I don't expect a website or a few words to fix everything. I just wanted to create something that reminds you how much you mean to me.

This little space is for us, for our memories, our recipes, our silly moments and all the beautiful things still waiting for us.

I love you.`;

export const DEFAULT_CHRISTMAS_LETTER_CONTENT = `To my favourite person,

Merry Christmas, Pandaaaaa.

If I could wrap up one thing for you this Christmas, it would be all the little moments that make you smile.

I know I am not perfect, and I know I have my moments, but I hope you never doubt how special you are to me.

Thank you for being part of my life, for all the memories we've made, and for all the little adventures still waiting for us.

I hope we get to make many more Christmas memories together.

With all my love.`;
