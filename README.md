# Our Little World — Private Couple's Digital Journal

A private, editorial digital journal built for two people with Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Lucide React, and dual-mode persistence (local SQLite + private disk storage out of the box, or Supabase PostgreSQL + Auth + private Storage for cloud deployment).

## Features

- **Home**: Warm editorial landing page featuring the close-embrace hero photograph (`1000353924.jpg`) in an ivory frame (`"My favourite place is next to you."`), configurable Days Together counter, featured memories (`1000353916.jpg`–`1000353922.jpg`), recently added memories and recipes, a shuffled personal note, and a closing note.
- **Memory Calendar & Our Memories**: Interactive monthly calendar with month/year navigation, highlighted memory dates, timeline view, search/tag/favourite filters, Polaroid multi-photo uploads with individual captions, and five initial sample memory entries using the couple photographs with editable placeholder dates.
- **Photo Gallery**: Masonry collage preserving original portrait and landscape aspect ratios, paper-like frames with subtle rotations, category/year/month filtering, multi-photo upload, edit/delete, and fullscreen lightbox with keyboard navigation.
- **Our Little Kitchen**: Shared digital cookbook with categories, search, favourites, dish photo uploads, interactive ingredient checklists, and step-by-step completion tracking.
- **Little Things**: Interactive 3D flip cards for reasons, love notes, gentle reminders, date ideas, places to visit, and bucket list checklists, plus a random Surprise Note drawer.
- **A Letter For You**: Interactive sealed envelope that unfolds the paper letter alongside the keepsake photograph (`1000353924.jpg`), with full edit-and-save persistence.
- **Privacy & Authentication**: All pages, API routes, private uploads, and couple photographs are gated behind authentication.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set a strong `APP_SESSION_SECRET` (and optionally customize `PARTNER_A_EMAIL`, `PARTNER_A_PASSWORD`, `PARTNER_B_EMAIL`, `PARTNER_B_PASSWORD`).
   - Default local partner accounts (when `.env` partner variables are not overridden):
     - Partner 1: `partner1@ourlittleworld.local` / `littleworld-one`
     - Partner 2: `partner2@ourlittleworld.local` / `littleworld-two`
3. Start the development server:
   ```bash
   npm run dev
   ```

## Deploying with Supabase (Production)

1. Create a Supabase project.
2. Run the SQL migration in `supabase/migrations/001_initial_schema.sql` inside the Supabase SQL Editor. This creates all tables, Row Level Security (`is_couple_member`) policies, and the private `couple-media` storage bucket.
3. In Supabase Authentication, create the two authorized partner accounts (with email + password) and insert a `couple_spaces` row (plus matching `profiles` rows) referencing those two partner emails/IDs.
4. Set the following environment variables on your host (e.g., Vercel):
   - `APP_SESSION_SECRET`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET=couple-media`
5. Build and run:
   ```bash
   npm run build
   npm start
   ```
