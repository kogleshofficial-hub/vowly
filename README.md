# VOWLY

VOWLY is a free habit accountability app for small squads. Members make a daily promise, capture a camera frame, and invite squadmates to witness their check-in.

## Stack
- Next.js App Router, React and TypeScript
- Tailwind CSS, Framer Motion and lucide-react
- Supabase Auth, PostgreSQL and private Storage
- Browser Canvas and server-side JPEG pixel-quality checks, plus Web Crypto SHA-256
- Vercel hosting

## Required configuration
Only the Supabase project URL, Supabase publishable/anon key, and the public app origin are required.

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

There are no external AI APIs, LLM/Vision SDKs, model keys, or paid verification services in the proof flow. The only application configuration required is the existing Supabase public connection settings.

## Proof capture
- The browser captures a frame directly from the active camera stream.
- Canvas inspects pixel luminance, variance and edge detail, rejecting dark/covered lenses and blank frames with the same clear retake message.
- The Next.js verification route decodes the uploaded JPEG locally and runs the same pixel-quality checks again. It makes no external AI, LLM or vision request.
- Web Crypto creates a SHA-256 hash of the encoded JPEG bytes.
- The server fetches the private uploaded image and independently checks its size, JPEG signature, pixel quality, and SHA-256 hash.
- A short-lived capture timestamp is stored with the proof.
- A successful quality-checked check-in adds 50 XP and updates personal progress and the squad streak through database triggers.
- The check-in is not proof that the user completed the stated habit. A determined user can manipulate their browser or camera input. Squadmates provide a separate human vouch.
- Squadmates can vouch once for another member's proof. A proof is marked peer-witnessed only after at least one valid squadmate vouch.

## Deploy
1. Create a dedicated Supabase project for VOWLY.
2. Apply `supabase/schema.sql`, then apply every migration in `supabase/migrations` in filename order.
3. Configure the three public environment variables above in Vercel.
4. Set the Supabase Auth Site URL and the exact `/auth/callback` redirect URL for your deployed origin.
5. Run `npm run typecheck`, `npm run lint`, and `npm run build`.

## Privacy and security
- Proof photos are stored in a private Storage bucket.
- Existing row-level security keeps check-ins within active squads.
- Vouches are unique per witness and proof, and self-vouching is rejected.
- Public proof sharing remains opt-in and revocable.
- Camera quality checks and hashes are integrity signals, not biometric identification or proof of real-world activity.
