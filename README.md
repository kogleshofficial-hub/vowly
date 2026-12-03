# VOWLY

VOWLY is a mobile-first habit accountability app for squads of up to four people. Phase 1 is free: no deposits, payouts, forfeitures, escrow or paid stakes.

## Stack
Next.js 14 App Router, TypeScript, Tailwind CSS, Supabase Auth/Postgres/Storage, optional Gemini 2.5 Flash.

## Setup
1. Create a dedicated Supabase project. Do not reuse a database belonging to another product.
2. Apply `supabase/schema.sql`, then every migration in `supabase/migrations` in filename order.
3. Configure `.env.local` from `.env.example`. Set the Supabase project URL, anon key and server-only service-role key. Never expose the service-role key to browser code.
4. Set `GEMINI_API_KEY` to enable AI image assessment. Without it, users can record a non-verified check-in with zero XP.
5. Configure Supabase Google OAuth and the redirect URL `https://YOUR_DOMAIN/auth/callback`.
6. Run `npm install && npm run dev`.

## Security
- The proof-images bucket is private and per-user object reads are restricted.
- Squad creation and joining use SECURITY DEFINER RPCs with membership and capacity checks.
- Profiles expose private statistics only to the owner; a limited view exposes basic peer identity.
- Direct client proof inserts cannot award XP. Verified XP requires the server-only service role and configured Gemini key.
- Phase 1 database constraints reject paid-mode squads and all ledger writes.
- Browser camera capture does not prove that an activity happened. AI output is a weak relevance signal, not a truth guarantee.

## Current scope
The app currently includes landing, email/password and Google OAuth entry, squad creation/joining, roster, camera capture, server-side AI assessment path and a private vertical share-card route. Social share exports, deadline reminders, a leaderboard and production operational monitoring remain future work.
