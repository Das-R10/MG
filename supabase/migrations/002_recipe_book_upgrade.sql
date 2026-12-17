-- Migration 002: Full Recipe Book Upgrade (Our Little Kitchen)
-- Extends recipes and adds recipe_images, recipe_ratings, cooking_journal, and recipe_bucket_list.

ALTER TABLE public.recipes DROP CONSTRAINT IF EXISTS recipes_category_check;

ALTER TABLE public.recipes
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cooked_date DATE,
  ADD COLUMN IF NOT EXISTS cooked_by TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_past_collection BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cook_again BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.recipes
  ADD CONSTRAINT recipes_category_check CHECK (
    category IN (
      'Bengali Specialities',
      'Indian Cuisine',
      'Chinese & Indo-Chinese',
      'Pasta & Italian',
      'Seafood',
      'Chicken',
      'Baking & Desserts',
      'Breakfast',
      'Snacks',
      'Drinks',
      'Experimental Recipes',
      'Our Future Recipes'
    )
  );

CREATE TABLE IF NOT EXISTS public.recipe_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_seed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recipe_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (recipe_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.cooking_journal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE SET NULL,
  recipe_title TEXT NOT NULL DEFAULT '',
  cooked_date DATE NOT NULL,
  cooked_by TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  rating INTEGER CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recipe_bucket_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recipes_couple_id ON public.recipes(couple_id);
CREATE INDEX IF NOT EXISTS idx_recipe_images_recipe_id ON public.recipe_images(recipe_id);
CREATE INDEX IF NOT EXISTS idx_recipe_ratings_recipe_id ON public.recipe_ratings(recipe_id);
CREATE INDEX IF NOT EXISTS idx_cooking_journal_couple_date ON public.cooking_journal(couple_id, cooked_date DESC);
CREATE INDEX IF NOT EXISTS idx_recipe_bucket_couple ON public.recipe_bucket_list(couple_id);

ALTER TABLE public.recipe_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cooking_journal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_bucket_list ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Couple members full access recipe_images" ON public.recipe_images
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_images.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_images.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  );

CREATE POLICY "Couple members full access recipe_ratings" ON public.recipe_ratings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_ratings.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_ratings.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  );

CREATE POLICY "Couple members full access cooking_journal" ON public.cooking_journal
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

CREATE POLICY "Couple members full access recipe_bucket_list" ON public.recipe_bucket_list
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));
