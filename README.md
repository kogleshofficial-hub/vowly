# VOWLY

VOWLY is a habit accountability app for small squads. Members make a daily promise, capture a camera frame, and invite squadmates to witness their check-in.

## Stack

- Next.js App Router, React and TypeScript
- Tailwind CSS, Framer Motion and lucide-react
- Supabase Auth, PostgreSQL and private Storage
- Browser Canvas, server-side JPEG pixel-quality checks and Web Crypto SHA-256
- Vercel hosting

## Required configuration

The application uses the dedicated VOWLY Supabase project and its public connection settings.

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Proof capture

- The browser captures a frame directly from the active camera stream.
- Canvas checks luminance, variance and edge detail before accepting an image.
- The Next.js verification route decodes the JPEG and repeats the image-quality checks.
- Web Crypto creates a SHA-256 hash of the encoded JPEG bytes.
- The server independently checks the uploaded image, image quality and hash.
- A successful quality-checked check-in updates personal progress and the squad streak through database triggers.
- A check-in records an image submission. It does not confirm that the stated habit happened.
- Squadmates can vouch once for another member's proof. A proof is marked peer-witnessed after a valid squadmate vouch.

## Account and profile

- Members can edit their display name, username, bio, avatar and primary habit.
- Profile updates are cached in the browser and synchronized to the signed-in account.
- Public visibility controls community discovery and leaderboard eligibility.
- Private profiles are excluded from public discovery and rankings.
- Squad proof blur settings are applied in the interface. Private image access remains enforced by database and storage policies.

## Deploy

1. Create a dedicated Supabase project for VOWLY.
2. Apply `supabase/schema.sql`, then apply every migration in `supabase/migrations` in filename order.
3. Configure the public Supabase connection settings above in Vercel.
4. Set the Supabase Auth Site URL and the exact `/auth/callback` redirect URL for your deployed origin.
5. Run `npm run typecheck`, `npm run lint`, and `npm run build`.

## Privacy and security

- Proof photos are stored in a private Storage bucket.
- Row Level Security controls access to account and squad data.
- Vouches are unique per witness and proof, and self-vouching is rejected.
- Public proof sharing remains opt-in and revocable.
- Image quality checks and hashes are integrity signals, not biometric identification or proof of real-world activity.
