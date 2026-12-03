import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ proofId: string }> },
) {
  const { proofId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(proofId)) {
    return NextResponse.json({ error: "Invalid proof identifier.", code: "INVALID_PROOF_ID" }, { status: 400 });
  }

  const db = await createClient();
  if (!db) return NextResponse.json({ error: "Database is not configured.", code: "DATABASE_NOT_CONFIGURED" }, { status: 503 });

  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Your VOWLY session has expired. Sign in again.", code: "AUTH_REQUIRED" }, { status: 401 });
  }

  const { data: proof, error } = await db
    .from("daily_proofs")
    .select("image_url,capture_quality_passed")
    .eq("id", proofId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("VOWLY proof image lookup failed.", { code: error.code, message: error.message });
    return NextResponse.json({ error: "VOWLY could not look up this proof. Please refresh and try again.", code: "PROOF_LOOKUP_FAILED" }, { status: 500 });
  }
  if (!proof) {
    return NextResponse.json({ error: "This proof was not found for your signed-in account.", code: "PROOF_NOT_FOUND" }, { status: 404 });
  }
  if (!proof.capture_quality_passed) {
    return NextResponse.json({ error: "This proof does not have a completed image-quality verification.", code: "PROOF_NOT_VERIFIED" }, { status: 409 });
  }
  if (typeof proof.image_url !== "string" || !proof.image_url || proof.image_url.startsWith("http")) {
    console.error("VOWLY proof image has an invalid stored path.", { proofId });
    return NextResponse.json({ error: "The saved proof image reference is invalid.", code: "INVALID_STORED_IMAGE_PATH" }, { status: 500 });
  }

  const { data: signed, error: signedError } = await db.storage
    .from("proof-images")
    .createSignedUrl(proof.image_url, 60);
  if (signedError || !signed) {
    console.error("VOWLY proof image signing failed.", { proofId, message: signedError?.message });
    return NextResponse.json({ error: "The private proof image could not be opened. The stored file may be missing or its storage permissions need repair.", code: "PROOF_STORAGE_SIGN_FAILED" }, { status: 502 });
  }

  const imageResponse = await fetch(signed.signedUrl, { cache: "no-store" });
  if (!imageResponse.ok) {
    console.error("VOWLY proof image fetch failed.", { proofId, status: imageResponse.status });
    return NextResponse.json({ error: "The private proof image file could not be fetched from storage.", code: "PROOF_STORAGE_FETCH_FAILED" }, { status: 502 });
  }

  const bytes = new Uint8Array(await imageResponse.arrayBuffer());
  if (bytes.byteLength < 1024 || bytes.byteLength > 5 * 1024 * 1024
      || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return NextResponse.json({ error: "The stored proof image is not a valid JPEG or is outside the allowed size.", code: "INVALID_STORED_JPEG" }, { status: 415 });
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
