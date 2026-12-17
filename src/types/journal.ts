export type PartnerRole = "partner_a" | "partner_b";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: PartnerRole;
  coupleId: string;
}

export interface CoupleSpace {
  id: string;
  title: string;
  partnerAEmail: string;
  partnerBEmail: string;
  partnerAName: string;
  partnerBName: string;
  relationshipStartDate: string;
  welcomeMessage: string;
  letterTitle: string;
  letterContent: string;
  christmasLetterContent: string;
  updatedAt: string;
}

export interface MemoryPhoto {
  id: string;
  coupleId: string;
  memoryId: string | null;
  storagePath: string;
  url: string;
  caption: string;
  takenDate: string | null;
  category: string;
  width: number | null;
  height: number | null;
  isSeed: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Memory {
  id: string;
  coupleId: string;
  title: string;
  memoryDate: string;
  isPlaceholderDate: boolean;
  location: string;
  description: string;
  tags: string[];
  isFavorite: boolean;
  featuredSlot: "holi" | "cozy" | "traditional" | "evening" | "hero" | null;
  photos: MemoryPhoto[];
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RecipeCategory =
  | "Bengali Specialities"
  | "Indian Cuisine"
  | "Chinese & Indo-Chinese"
  | "Pasta & Italian"
  | "Seafood"
  | "Chicken"
  | "Baking & Desserts"
  | "Breakfast"
  | "Snacks"
  | "Drinks"
  | "Experimental Recipes"
  | "Our Future Recipes";

export type RecipeDifficulty = "Easy" | "Medium" | "Project";

export interface RecipeImage {
  id: string;
  recipeId: string;
  imagePath: string;
  imageUrl: string;
  caption: string;
  displayOrder: number;
  isSeed: boolean;
}

export interface RecipeIngredient {
  id: string;
  recipeId: string;
  name: string;
  quantity: string;
  unit: string;
  sortOrder: number;
}

export interface RecipeStep {
  id: string;
  recipeId: string;
  instruction: string;
  stepNumber: number;
}

export interface RecipeRating {
  id: string;
  recipeId: string;
  userId: string;
  userName: string;
  rating: number;
  review: string;
  updatedAt: string;
}

export interface CookingJournalEntry {
  id: string;
  coupleId: string;
  recipeId: string | null;
  recipeTitle: string;
  cookedDate: string;
  cookedBy: string;
  photoPath: string | null;
  photoUrl: string | null;
  rating: number | null;
  notes: string;
  createdAt: string;
}

export interface RecipeBucketItem {
  id: string;
  coupleId: string;
  title: string;
  description: string;
  completed: boolean;
  createdAt: string;
}

export interface Recipe {
  id: string;
  coupleId: string;
  name: string;
  description: string;
  coverPhotoPath: string | null;
  coverPhotoUrl: string | null;
  images: RecipeImage[];
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: RecipeDifficulty;
  category: RecipeCategory;
  tags: string[];
  cuisine: string;
  personalNotes: string;
  cookedDate: string | null;
  cookedBy: string;
  isPastCollection: boolean;
  cookAgain: boolean;
  isFavorite: boolean;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  ratings: RecipeRating[];
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NoteCategory =
  | "reasons_love"
  | "love_note"
  | "reminder"
  | "together"
  | "places"
  | "date_idea"
  | "bucket_list";

export interface PersonalNote {
  id: string;
  coupleId: string;
  category: NoteCategory;
  title: string;
  content: string;
  isCompleted: boolean;
  authorName: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NotebookEntryStatus = "unresolved" | "addressed";

export interface HeartbreakNotebookEntry {
  id: string;
  coupleId: string;
  title: string;
  whatHappened: string;
  howItFelt: string;
  wishDifferently: string;
  entryDate: string | null;
  status: NotebookEntryStatus;
  isAcknowledged: boolean;
  acknowledgedAt: string | null;
  partnerResponse: string;
  respondedBy: string;
  respondedAt: string | null;
  createdBy: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}
