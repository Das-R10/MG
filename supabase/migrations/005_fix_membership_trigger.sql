-- Migration 005: Allow internal auth signup trigger & service_role to link partner_a_id / partner_b_id
-- while still blocking anon/authenticated client sessions from modifying membership columns.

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
