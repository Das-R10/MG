-- Migration 004: Temporary Christmas Love Letter & Heartbreak Notebook
-- Preserves all existing data.

-- 1. Add christmas_letter_content to couple_spaces
ALTER TABLE public.couple_spaces
  ADD COLUMN IF NOT EXISTS christmas_letter_content TEXT NOT NULL DEFAULT '';

-- 2. Create heartbreak_notebook_entries ("Things I Need You To Understand")
CREATE TABLE IF NOT EXISTS public.heartbreak_notebook_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  what_happened TEXT NOT NULL,
  how_it_felt TEXT NOT NULL DEFAULT '',
  wish_differently TEXT NOT NULL DEFAULT '',
  entry_date DATE,
  status TEXT NOT NULL DEFAULT 'unresolved' CHECK (status IN ('unresolved', 'addressed')),
  is_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  partner_response TEXT NOT NULL DEFAULT '',
  responded_by TEXT NOT NULL DEFAULT '',
  responded_at TIMESTAMPTZ,
  author_name TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notebook_couple_created
  ON public.heartbreak_notebook_entries(couple_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_notebook_updated_at ON public.heartbreak_notebook_entries;
CREATE TRIGGER trg_notebook_updated_at
  BEFORE UPDATE ON public.heartbreak_notebook_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.heartbreak_notebook_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Couple members full access notebook" ON public.heartbreak_notebook_entries;
CREATE POLICY "Couple members full access notebook" ON public.heartbreak_notebook_entries
  FOR ALL USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));
