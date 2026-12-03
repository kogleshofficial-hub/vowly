# VOWLY

VOWLY is a mobile-first accountability product for small habit squads of up to four people. Phase 1 is deliberately free. There are no deposits, payouts, forfeitures, escrow, subscriptions or real-money stakes.

## Stack
- Next.js App Router and TypeScript
- Tailwind CSS, Framer Motion and lucide-react
- Supabase Auth, Postgres and private Storage
- Optional Gemini 2.5 Flash relevance assessment

## Deploy and configure
1. Use a dedicated Supabase project. Never point VOWLY at another product's database.
2. Apply `supabase/schema.sql`, then every file in `supabase/migrations` in filename order.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel.
4. Optional AI assessment requires `GEMINI_API_KEY` and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Never prefix the service key with `NEXT_PUBLIC_` or expose it to client code.
5. Configure Supabase Auth Site URL and redirect URLs for your Vercel domain, including `/auth/callback`. Enable Google OAuth only after configuring its provider credentials in Supabase.
6. Set `NEXT_PUBLIC_APP_URL` to the canonical production URL. Keep `ENABLE_STAKES_MODE=false`.
7. Install dependencies and run `npm run typecheck` and `npm run build`.

## Phase 1 behavior
- Squads support 2–4 active members, one active squad per user, and 7/14/30-day cycles.
- Proof images are stored in a private bucket. The current UI captures from the camera and does not expose a gallery picker.
- Without both Gemini and the server-only Supabase service key, submissions are recorded as unverified check-ins and award 0 XP.
- Even with AI enabled, image assessment is only a weak relevance signal. It cannot establish that a habit was completed or that a photo is authentic.
- The database rejects paid-mode squads and blocks all ledger mutations. Do not enable money features in Phase 1.
- Peer identity is limited to basic squad information. Proof image reads are restricted to the uploader.

## Security model
- Row Level Security is enabled on all application tables.
- Squad creation and joining use narrowly scoped RPCs with membership/capacity checks.
- Public profile access is not granted. A security-invoker peer view uses private helper functions for membership checks.
- Client proof inserts are restricted to unverified records with zero XP. Trusted XP is server-only.
- Service credentials must remain in server-side environment variables.

## Known release boundaries
The current release includes the landing page, email/password auth entry, Google OAuth entry (provider setup required), squad creation/joining, roster, camera proof capture, optional server-side assessment, and a private 9:16 share-card route. Public share links, one-tap image export, a full global leaderboard, deadline notifications, moderation tooling, formal privacy/legal review, and production monitoring are not yet implemented. Do not market these as shipped features.
