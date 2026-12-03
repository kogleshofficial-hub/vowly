# VOWLY

VOWLY is a mobile-first habit accountability app for small squads of up to four people. Phase 1 is free: no deposits, payouts, forfeitures, escrow, subscriptions or real-money stakes.

## Stack
- Next.js 16 App Router, React 19 and TypeScript
- Tailwind CSS, Framer Motion and lucide-react
- Supabase Auth, PostgreSQL and private Storage
- Optional Gemini 2.5 Flash image relevance assessment
- Vercel production deployment

## Core product behavior
- Email/password and Google OAuth entry points. Google remains unavailable until the project owner supplies Google OAuth credentials in Supabase.
- Create or join a 2–4 member squad using a six-character invite code. Invite links preserve and prefill the code after authentication.
- Personal habit check-ins through browser camera capture. The UI does not offer gallery upload; the server checks the JPEG signature and enforces a 5 MB limit.
- The optional AI step is an image relevance assessment only. It cannot prove that an activity happened or that the image is authentic. XP is awarded only when the configured model classifies the image as relevant; otherwise the check-in receives 0 XP.
- With no Gemini key and server-only service role key, check-ins are recorded as unassessed and award 0 XP.
- Squad proof photos remain private. Other members' images become accessible only after the viewer has submitted a check-in for that same squad and date.
- Shared squad streaks grow when all active members check in. Personal streaks and earned progress are never erased because of another member.
- Authenticated global leaderboard shows display name, avatar, XP, streak and tier only.
- Public share links are opt-in and revocable. They expose only the check-in summary: display name, earned XP, date, current streak, tier and whether an AI relevance assessment ran. They never publish proof images, email addresses or habit titles.
- 9:16 share cards can be exported to PNG in the browser.
- Invite links can be copied or shared through WhatsApp and Telegram.
- Deadline countdown and browser reminders work while the dashboard is open. They are not background push notifications.

## Deploy and configure
1. Use the dedicated VOWLY Supabase project. Never point VOWLY at another product's database.
2. Apply `supabase/schema.sql`, then every migration in `supabase/migrations` in filename order.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel.
4. Optional AI relevance assessment and XP awards require `GEMINI_API_KEY` and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Both are server-only. Never prefix the service key with `NEXT_PUBLIC_`.
5. Set Supabase Auth Site URL to the canonical Vercel origin and allow the exact `/auth/callback` redirect URL. Add Google OAuth credentials only after creating the OAuth client in Google Cloud and configuring the Supabase Google provider.
6. Keep `ENABLE_STAKES_MODE=false`. The database also enforces Phase 1 money restrictions independently of this flag.
7. Run `npm run lint`, `npm run typecheck`, `npm audit` and `npm run build` before release.

## Security notes
- Row Level Security is enabled on application tables.
- Squad creation/joining use narrowly scoped RPCs. Privileged helpers live in the unexposed `private` schema; exposed RPC wrappers are security-invoker functions.
- Client proof insertion is restricted to unassessed records with zero XP. Trusted XP writes require server-side credentials.
- Proof image Storage bucket is private. Signed access is short-lived and squadmate access depends on the viewer's own daily check-in.
- Public share cards are opt-in, token-based and return only non-sensitive summary fields. Their tokens can be revoked by the owner.
- The stakes ledger is inaccessible in Phase 1. Database triggers deny ledger mutations and squad constraints reject paid-mode records.

## Outstanding owner configuration / release operations
- Google OAuth Client ID/Secret and Supabase redirect allow-list must be configured by the project owner.
- Add `GEMINI_API_KEY` and the server-only `SUPABASE_SERVICE_ROLE_KEY` through Vercel's encrypted environment-variable settings to activate optional assessment and XP awards.
- Enable Supabase leaked-password protection in Auth settings.
- Browser reminders do not replace production push notifications. Push requires a push service, VAPID keys and a permission/retention design.
- Complete privacy policy, terms, retention/deletion flows, incident response, abuse reporting and security review before a broad public release.
