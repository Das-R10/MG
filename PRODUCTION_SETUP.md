# Our Little World — Production Deployment, Security & Backup Guide

## 1. Supabase Setup (Free Tier Compatible)

1. **Create a Supabase Project** at https://supabase.com (Free Plan: 500 MB PostgreSQL, 1 GB File Storage, 5 GB egress/month).
2. **Apply SQL Migrations in Exact Order** inside the Supabase SQL Editor:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_recipe_book_upgrade.sql`
   - `supabase/migrations/003_production_hardening.sql`
   - `supabase/migrations/004_christmas_and_notebook.sql`
3. **Disable Public Signups & Configure Redirects**:
   - In Supabase Dashboard → **Authentication → Providers → Email**:
     - Keep **Enable Email provider** ON.
     - Set **Allow new users to sign up** to **OFF** (prevents unauthorized registration; accounts are created only via `scripts/provision-couple.mjs`).
     - **Important**: Hosted Supabase Auth requires passwords to be **at least 6 characters long** (e.g. `230500` / `136500` or stronger passphrases rather than 4-digit PINs).
   - In **Authentication → URL Configuration**:
     - Set **Site URL** to your production Vercel URL (`https://your-domain.vercel.app`).
     - Add `https://your-domain.vercel.app/auth/callback` and `http://localhost:3000/auth/callback` to **Redirect URLs**.
4. **Provision the Two Authorised Partner Accounts & Migrate the 13 Private Photos**:
   - Fill out `.env.local` locally with your Supabase URL, Anon Key, Service Role Key (for CLI scripts only), and both partners' real emails/passwords.
   - Run:
     ```bash
     node --env-file=.env.local scripts/provision-couple.mjs
     node --env-file=.env.local scripts/migrate-to-supabase.mjs
     ```
   - Verify in Supabase Dashboard → **Storage** that all 3 buckets (`couple-memories`, `couple-recipes`, `couple-documents`) are **Private** (`Public = false`) and contain the 5 couple photos and 8 recipe photos.

## 2. Vercel Deployment (Hobby Tier Compatible)

1. Push the repository to a **private GitHub repository** (`.gitignore` excludes `.env*`, `.data/`, `private-assets/`, and root image files).
2. Import the repository in **Vercel → Add New Project**.
3. Configure **Environment Variables** in Vercel (Production & Preview):
   - `NEXT_PUBLIC_SITE_URL` (`https://your-domain.vercel.app`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `APP_SESSION_SECRET` (random 32+ char string)
   - *(Do NOT add `SUPABASE_SERVICE_ROLE_KEY` to Vercel unless you run server admin scripts there; normal app runtime enforces RLS using the authenticated user's session.)*
4. Deploy!

## 3. Free-Tier Limitations to Know

- **Supabase Free Inactivity Pause**: Projects with no database activity for **7 consecutive days** are paused automatically and must be resumed from the Supabase Dashboard.
- **Database Limit**: 500 MB PostgreSQL storage.
- **File Storage & Egress**: 1 GB total across private buckets; 5 GB monthly egress (client-side WebP conversion is enabled automatically to keep uploaded photos around ~150–350 KB).
- **Backups**: Supabase Free **does NOT include automatic daily backups or Point-in-Time Recovery (PITR)**.

## 4. Database Backup & Data Recovery Procedure

Never rely on GitHub for user-uploaded photos or database content. Back up manually on a regular schedule:

### A. Export PostgreSQL Database
Using the Supabase CLI or `pg_dump` (with your Database Connection String from Supabase Settings → Database):
```bash
pg_dump "postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres" \
  --schema=public --no-owner --no-privileges -F c -f backup-our-little-world-$(date +%F).dump
```

### B. Back Up Private Supabase Storage Buckets
Use the Supabase CLI or a small Node script with `SUPABASE_SERVICE_ROLE_KEY` to download all objects from `couple-memories`, `couple-recipes`, and `couple-documents` into an encrypted external drive or private cloud backup folder.

### C. Restore Database & Storage
1. Restore database:
   ```bash
   pg_restore --clean --if-exists -d "postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres" backup-file.dump
   ```
2. Re-upload backed-up objects into `couple-memories`, `couple-recipes`, and `couple-documents` preserving their exact `<couple_id>/<filename>` paths.
