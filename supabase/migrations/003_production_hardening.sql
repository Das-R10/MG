-- Migration 003: Production Hardening, 3 Private Storage Buckets, Strict RLS & User Preferences
-- Run after 001_initial_schema.sql and 002_recipe_book_upgrade.sql.

-- 1. Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply updated_at triggers safely
DROP TRIGGER IF EXISTS trg_couple_spaces_updated_at ON public.couple_spaces;
CREATE TRIGGER trg_couple_spaces_updated_at
  BEFORE UPDATE ON public.couple_spaces
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_memories_updated_at ON public.memories;
CREATE TRIGGER trg_memories_updated_at
  BEFORE UPDATE ON public.memories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_recipes_updated_at ON public.recipes;
CREATE TRIGGER trg_recipes_updated_at
  BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_personal_notes_updated_at ON public.personal_notes;
CREATE TRIGGER trg_personal_notes_updated_at
  BEFORE UPDATE ON public.personal_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. File & Bucket Metadata Columns (preserves existing rows)
ALTER TABLE public.memory_photos
  ADD COLUMN IF NOT EXISTS bucket_name TEXT NOT NULL DEFAULT 'couple-memories',
  ADD COLUMN IF NOT EXISTS mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  ADD COLUMN IF NOT EXISTS size_bytes BIGINT NOT NULL DEFAULT 0;

ALTER TABLE public.recipe_images
  ADD COLUMN IF NOT EXISTS bucket_name TEXT NOT NULL DEFAULT 'couple-recipes',
  ADD COLUMN IF NOT EXISTS mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  ADD COLUMN IF NOT EXISTS size_bytes BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS width INTEGER,
  ADD COLUMN IF NOT EXISTS height INTEGER;

ALTER TABLE public.recipes
  ADD COLUMN IF NOT EXISTS cover_bucket TEXT NOT NULL DEFAULT 'couple-recipes',
  ADD COLUMN IF NOT EXISTS cover_mime_type TEXT,
  ADD COLUMN IF NOT EXISTS cover_size_bytes BIGINT NOT NULL DEFAULT 0;

-- 3. Private Document Attachments table (couple-documents bucket)
CREATE TABLE IF NOT EXISTS public.couple_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  bucket_name TEXT NOT NULL DEFAULT 'couple-documents',
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_couple_documents_updated_at ON public.couple_documents;
CREATE TRIGGER trg_couple_documents_updated_at
  BEFORE UPDATE ON public.couple_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. User Preferences table
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  compact_gallery BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_memories_couple_date ON public.memories(couple_id, memory_date DESC);
CREATE INDEX IF NOT EXISTS idx_memory_photos_couple ON public.memory_photos(couple_id, taken_date DESC);
CREATE INDEX IF NOT EXISTS idx_personal_notes_couple_cat ON public.personal_notes(couple_id, category);
CREATE INDEX IF NOT EXISTS idx_couple_documents_couple ON public.couple_documents(couple_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_user ON public.user_preferences(user_id);

-- 5. Strict 2-Partner Membership Enforcement
-- Automatically link newly confirmed invited partner profile to couple_spaces without permitting arbitrary signups
CREATE OR REPLACE FUNCTION public.handle_partner_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  matched_space public.couple_spaces%ROWTYPE;
BEGIN
  SELECT * INTO matched_space
  FROM public.couple_spaces
  WHERE LOWER(partner_a_email) = LOWER(NEW.email)
     OR LOWER(partner_b_email) = LOWER(NEW.email)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorised account: email % is not invited to a couple workspace.', NEW.email;
  END IF;

  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    LOWER(NEW.email),
    COALESCE(NEW.raw_user_meta_data ->> 'display_name', SPLIT_PART(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  IF LOWER(matched_space.partner_a_email) = LOWER(NEW.email) AND matched_space.partner_a_id IS NULL THEN
    UPDATE public.couple_spaces SET partner_a_id = NEW.id WHERE id = matched_space.id;
  ELSIF LOWER(matched_space.partner_b_email) = LOWER(NEW.email) AND matched_space.partner_b_id IS NULL THEN
    UPDATE public.couple_spaces SET partner_b_id = NEW.id WHERE id = matched_space.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_partner ON auth.users;
CREATE TRIGGER on_auth_user_created_partner
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_partner_user_created();

-- Prevent members from altering partner_a_id, partner_b_id, partner_a_email, partner_b_email via normal client UPDATE
CREATE OR REPLACE FUNCTION public.protect_couple_membership_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() <= 1
     AND current_setting('role', TRUE) IN ('anon', 'authenticated') THEN
    IF NEW.partner_a_id IS DISTINCT FROM OLD.partner_a_id
       OR NEW.partner_b_id IS DISTINCT FROM OLD.partner_b_id
       OR LOWER(NEW.partner_a_email) IS DISTINCT FROM LOWER(OLD.partner_a_email)
       OR LOWER(NEW.partner_b_email) IS DISTINCT FROM LOWER(OLD.partner_b_email) THEN
      RAISE EXCEPTION 'Workspace membership cannot be modified from client sessions.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_couple_membership ON public.couple_spaces;
CREATE TRIGGER trg_protect_couple_membership
  BEFORE UPDATE ON public.couple_spaces
  FOR EACH ROW EXECUTE FUNCTION public.protect_couple_membership_columns();

-- Harden is_couple_member to strictly require authenticated user ID match once linked (or verified email before first link)
CREATE OR REPLACE FUNCTION public.is_couple_member(space_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.couple_spaces cs
    WHERE cs.id = space_id
      AND (
        cs.partner_a_id = auth.uid()
        OR cs.partner_b_id = auth.uid()
        OR (cs.partner_a_id IS NULL AND LOWER(cs.partner_a_email) = LOWER(COALESCE(auth.jwt() ->> 'email', '')))
        OR (cs.partner_b_id IS NULL AND LOWER(cs.partner_b_email) = LOWER(COALESCE(auth.jwt() ->> 'email', '')))
      )
  );
$$;

-- Enable RLS on new tables
ALTER TABLE public.couple_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Couple members full access documents" ON public.couple_documents;
CREATE POLICY "Couple members full access documents" ON public.couple_documents
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

DROP POLICY IF EXISTS "User manages own preferences" ON public.user_preferences;
CREATE POLICY "User manages own preferences" ON public.user_preferences
  FOR ALL USING (user_id = auth.uid() AND public.is_couple_member(couple_id))
  WITH CHECK (user_id = auth.uid() AND public.is_couple_member(couple_id));

-- 6. Three Private Supabase Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'couple-memories',
    'couple-memories',
    FALSE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'couple-recipes',
    'couple-recipes',
    FALSE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'couple-documents',
    'couple-documents',
    FALSE,
    15728640,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop legacy single-bucket storage policies if present
DROP POLICY IF EXISTS "Couple members read private media" ON storage.objects;
DROP POLICY IF EXISTS "Couple members upload private media" ON storage.objects;
DROP POLICY IF EXISTS "Couple members delete private media" ON storage.objects;

-- Strict workspace-scoped storage policies for all 3 private buckets
CREATE POLICY "Couple members read private buckets" ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('couple-memories', 'couple-recipes', 'couple-documents')
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members upload private buckets" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('couple-memories', 'couple-recipes', 'couple-documents')
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members update private buckets" ON storage.objects
  FOR UPDATE USING (
    bucket_id IN ('couple-memories', 'couple-recipes', 'couple-documents')
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members delete private buckets" ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('couple-memories', 'couple-recipes', 'couple-documents')
    AND auth.role() = 'authenticated'
    AND public.is_couple_member((storage.foldername(name))[1]::uuid)
  );
