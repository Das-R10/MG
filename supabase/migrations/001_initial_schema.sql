-- Our Little World — Private Couple's Digital Journal Schema
-- Run this migration in Supabase SQL Editor or via Supabase CLI.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (linked 1:1 to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_initial TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Couple Shared Space (strictly 2 authorized partner accounts)
CREATE TABLE IF NOT EXISTS public.couple_spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'Our Little World',
  partner_a_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  partner_b_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  partner_a_email TEXT NOT NULL,
  partner_b_email TEXT NOT NULL,
  relationship_start_date DATE NOT NULL DEFAULT '2024-02-14',
  welcome_message TEXT NOT NULL DEFAULT 'A quiet corner of the internet that belongs only to the two of us.',
  letter_title TEXT NOT NULL DEFAULT 'A Letter For You',
  letter_content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function to enforce strict 2-partner membership at the RLS level
CREATE OR REPLACE FUNCTION public.is_couple_member(space_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.couple_spaces cs
    WHERE cs.id = space_id
      AND (
        cs.partner_a_id = auth.uid()
        OR cs.partner_b_id = auth.uid()
        OR LOWER(cs.partner_a_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
        OR LOWER(cs.partner_b_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
      )
  );
$$;

-- 3. Memories (Calendar & Scrapbook entries)
CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  memory_date DATE NOT NULL,
  is_placeholder_date BOOLEAN NOT NULL DEFAULT FALSE,
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  featured_slot TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Memory Photos (Used in both Memory Scrapbooks & Photo Gallery)
CREATE TABLE IF NOT EXISTS public.memory_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  memory_id UUID REFERENCES public.memories(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  taken_date DATE,
  category TEXT NOT NULL DEFAULT 'Everyday',
  width INTEGER,
  height INTEGER,
  is_seed BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Recipes (Our Little Kitchen)
CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover_photo_path TEXT,
  prep_time_minutes INTEGER NOT NULL DEFAULT 15,
  cook_time_minutes INTEGER NOT NULL DEFAULT 20,
  servings INTEGER NOT NULL DEFAULT 2,
  difficulty TEXT NOT NULL DEFAULT 'Easy' CHECK (difficulty IN ('Easy', 'Medium', 'Project')),
  category TEXT NOT NULL DEFAULT 'Dinner' CHECK (
    category IN ('Breakfast', 'Lunch', 'Dinner', 'Desserts', 'Baking', 'Snacks', 'Drinks', 'Special recipes')
  ),
  cuisine TEXT NOT NULL DEFAULT 'Home-cooked',
  personal_notes TEXT NOT NULL DEFAULT '',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Recipe Ingredients
CREATE TABLE IF NOT EXISTS public.recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 7. Recipe Steps
CREATE TABLE IF NOT EXISTS public.recipe_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  instruction TEXT NOT NULL,
  step_number INTEGER NOT NULL
);

-- 8. Personal Notes & Bucket List Items (Little Things)
CREATE TABLE IF NOT EXISTS public.personal_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (
    category IN (
      'reasons_love',
      'love_note',
      'reminder',
      'together',
      'places',
      'date_idea',
      'bucket_list'
    )
  ),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  author_name TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_notes ENABLE ROW LEVEL SECURITY;

-- Policies: Profiles (partners can view their own & partner profile)
CREATE POLICY "Partners view profiles" ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.couple_spaces cs
      WHERE (cs.partner_a_id = auth.uid() AND cs.partner_b_id = profiles.id)
         OR (cs.partner_b_id = auth.uid() AND cs.partner_a_id = profiles.id)
    )
  );

CREATE POLICY "User updates own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- Policies: Couple Spaces
CREATE POLICY "Couple members read space" ON public.couple_spaces
  FOR SELECT USING (public.is_couple_member(id));

CREATE POLICY "Couple members update space" ON public.couple_spaces
  FOR UPDATE USING (public.is_couple_member(id));

-- Policies: Memories
CREATE POLICY "Couple members full access memories" ON public.memories
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Policies: Memory Photos
CREATE POLICY "Couple members full access photos" ON public.memory_photos
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Policies: Recipes
CREATE POLICY "Couple members full access recipes" ON public.recipes
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Policies: Recipe Ingredients (via parent recipe)
CREATE POLICY "Couple members full access ingredients" ON public.recipe_ingredients
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_ingredients.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_ingredients.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  );

-- Policies: Recipe Steps (via parent recipe)
CREATE POLICY "Couple members full access steps" ON public.recipe_steps
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_steps.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_steps.recipe_id
        AND public.is_couple_member(r.couple_id)
    )
  );

-- Policies: Personal Notes
CREATE POLICY "Couple members full access notes" ON public.personal_notes
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Private Storage Bucket for uploaded couple photographs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'couple-media',
  'couple-media',
  FALSE,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Couple members read private media" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'couple-media'
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members upload private media" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'couple-media'
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members delete private media" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'couple-media'
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );
