import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ proofId: string }> },
) {
  const { proofId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(proofId)) {
    return NextResponse.json({ error: "Invalid proof identifier." }, { status: 400 });
  }

  const db = await createClient();
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: proof, error } = await db
    .from("daily_proofs")
    .select("image_url,capture_quality_passed")
    .eq("id", proofId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !proof || !proof.capture_quality_passed) {
    return NextResponse.json({ error: "The verified proof photo is unavailable." }, { status: 404 });
  }

  const { data: signed, error: signedError } = await db.storage
    .from("proof-images")
    .createSignedUrl(proof.image_url, 60);
  if (signedError || !signed) {
    return NextResponse.json({ error: "The private proof photo could not be opened." }, { status: 404 });
  }

  const imageResponse = await fetch(signed.signedUrl, { cache: "no-store" });
  if (!imageResponse.ok) {
    return NextResponse.json({ error: "The proof photo could not be fetched." }, { status: 502 });
  }
  const bytes = new Uint8Array(await imageResponse.arrayBuffer());
  if (bytes.byteLength < 1024 || bytes.byteLength > 5 * 1024 * 1024
      || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return NextResponse.json({ error: "The stored proof photo is not a valid JPEG." }, { status: 415 });
  }

  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
