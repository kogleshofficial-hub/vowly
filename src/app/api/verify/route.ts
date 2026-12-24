import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { decode as decodeJpeg } from "jpeg-js";
import { z } from "zod";
import { analyzePixelBuffer } from "@/lib/smartVerify";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const schema = z.object({
  squadId: z.string().uuid(),
  storagePath: z.string().min(10).max(500),
  previewPath: z.string().min(10).max(500),
  proofHash: z.string().regex(/^[a-f0-9]{64}$/i),
  capturedAt: z.string().datetime({ offset: true }),
  habitTitle: z.string().trim().min(3).max(120),
  isPublic: z.boolean().default(false),
  caption: z.string().max(100).default(""),
});

function dateKeyInTimeZone(value: Date, timeZone: string): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(value);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(value);
  }
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return part("year") + "-" + part("month") + "-" + part("day");
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

export async function POST(request: Request) {
  try {
    const db = await createClient();
    if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

    const { data: { user } } = await db.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid proof details." }, { status: 400 });

    const { squadId, storagePath, previewPath, proofHash, capturedAt, habitTitle, isPublic, caption } = parsed.data;
    const expectedPath = new RegExp("^" + squadId + "/" + user.id + "/" + UUID + "\\.jpg$", "i");
    if (!expectedPath.test(storagePath) || previewPath !== storagePath.replace(/\.jpg$/i, ".preview.jpg")) {
      return NextResponse.json({ error: "The proof image path is not valid for this account." }, { status: 400 });
    }

    const capturedTime = new Date(capturedAt).getTime();
    const now = Date.now();
    if (!Number.isFinite(capturedTime) || capturedTime > now + 30_000 || now - capturedTime > 5 * 60_000) {
      return NextResponse.json({ error: "The camera capture expired. Take a new live photo." }, { status: 400 });
    }

    const { data: member, error: memberError } = await db.from("squad_members")
      .select("id,habit_title")
      .eq("squad_id", squadId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();

    if (memberError) return NextResponse.json({ error: "Could not confirm squad membership." }, { status: 400 });
    if (!member) return NextResponse.json({ error: "An active squad membership is required." }, { status: 403 });

    const { data: preferences } = await db.from("profile_preferences")
      .select("primary_habit,timezone")
      .eq("user_id", user.id)
      .maybeSingle();
    if (habitTitle !== member.habit_title && habitTitle !== (preferences?.primary_habit ?? "")) {
      return NextResponse.json({ error: "Choose one of your saved habits." }, { status: 400 });
    }

    const today = dateKeyInTimeZone(new Date(), preferences?.timezone ?? "UTC");
    const { data: existingProof, error: existingError } = await db.from("daily_proofs")
      .select("id")
      .eq("squad_id", squadId)
      .eq("user_id", user.id)
      .eq("proof_date", today)
      .maybeSingle();

    if (existingError) return NextResponse.json({ error: "Could not check today's submission." }, { status: 400 });
    if (existingProof) return NextResponse.json({ error: "Today's check-in is already recorded." }, { status: 409 });

    const { data: signed, error: signedError } = await db.storage.from("proof-images").createSignedUrl(storagePath, 90);
    if (signedError || !signed) return NextResponse.json({ error: "The private proof image could not be read." }, { status: 400 });

    const imageResponse = await fetch(signed.signedUrl, { cache: "no-store" });
    if (!imageResponse.ok) return NextResponse.json({ error: "Could not read the uploaded camera frame." }, { status: 400 });

    const contentLength = Number(imageResponse.headers.get("content-length") ?? 0);
    if (contentLength > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Image exceeds the 5 MB limit." }, { status: 413 });

    const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (imageBytes.byteLength < 1024 || imageBytes.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "The captured image size is invalid." }, { status: 400 });
    }

    if (imageBytes[0] !== 0xff || imageBytes[1] !== 0xd8 || imageBytes[2] !== 0xff) {
      return NextResponse.json({ error: "Only JPEG camera captures are accepted." }, { status: 415 });
    }

    const serverHash = createHash("sha256").update(imageBytes).digest("hex");
    if (serverHash.toLowerCase() !== proofHash.toLowerCase()) {
      return NextResponse.json({ error: "The uploaded image does not match its capture hash. Please retake it." }, { status: 422 });
    }

    let decoded;
    try {
      decoded = decodeJpeg(Buffer.from(imageBytes), {
        useTArray: true,
        formatAsRGBA: true,
        tolerantDecoding: false,
        maxResolutionInMP: 8,
        maxMemoryUsageInMB: 96,
      });
      if (decoded.width < 240 || decoded.height < 240) {
        return NextResponse.json({ error: "The camera image is too small. Use a higher-resolution camera." }, { status: 422 });
      }
    } catch {
      return NextResponse.json({ error: "The JPEG could not be decoded. Please retake the camera photo." }, { status: 415 });
    }

    const pixelQuality = analyzePixelBuffer(decoded.data, decoded.width, decoded.height);
    if (!pixelQuality.passed) {
      return NextResponse.json({ error: pixelQuality.message ?? "The camera image did not pass the quality check." }, { status: 422 });
    }

    // Locked squad previews must be a tiny JPEG. The full-size original stays behind the separate check-in policy.
    const { data: previewSigned, error: previewSignedError } = await db.storage.from("proof-images").createSignedUrl(previewPath, 90);
    if (previewSignedError || !previewSigned) {
      return NextResponse.json({ error: "The private preview could not be read." }, { status: 400 });
    }

    const previewResponse = await fetch(previewSigned.signedUrl, { cache: "no-store" });
    if (!previewResponse.ok) return NextResponse.json({ error: "Could not read the private preview." }, { status: 400 });
    const previewBytes = new Uint8Array(await previewResponse.arrayBuffer());
    if (previewBytes.byteLength < 100 || previewBytes.byteLength > 100_000 ||
        previewBytes[0] !== 0xff || previewBytes[1] !== 0xd8 || previewBytes[2] !== 0xff) {
      return NextResponse.json({ error: "The locked preview is not a valid small JPEG." }, { status: 422 });
    }

    try {
      const preview = decodeJpeg(Buffer.from(previewBytes), {
        useTArray: true,
        formatAsRGBA: true,
        tolerantDecoding: false,
        maxResolutionInMP: 0.02,
        maxMemoryUsageInMB: 8,
      });
      if (preview.width !== 96 || preview.height !== 120) {
        return NextResponse.json({ error: "The locked preview must be 96 by 120 pixels." }, { status: 422 });
      }
    } catch {
      return NextResponse.json({ error: "The locked preview could not be decoded." }, { status: 415 });
    }

    const { data: proofId, error: recordError } = await db.rpc("record_live_proof", {
      p_squad_id: squadId,
      p_storage_path: storagePath,
      p_proof_hash: serverHash,
      p_captured_at: capturedAt,
      p_habit_title: habitTitle,
      p_is_public: isPublic,
      p_caption: caption.trim(),
      p_preview_path: previewPath,
    });

    if (recordError) {
      console.error("VOWLY live proof recording failed.", {
        code: recordError.code ?? "UNKNOWN",
        message: recordError.message ?? "Unknown database error",
        hint: recordError.hint ?? undefined,
      });
      if (recordError.code === "23505") return NextResponse.json({ error: "Today's check-in is already recorded." }, { status: 409 });
      if (recordError.code === "42501") return NextResponse.json({ error: "An active squad membership and saved habit are required." }, { status: 403 });
      if (recordError.code === "23514") return NextResponse.json({ error: "A proof reward rule rejected this check-in. The issue has been logged; please try again." }, { status: 500 });
      return NextResponse.json({ error: "Could not record this proof. The issue has been logged; please try again." }, { status: 500 });
    }

    const { data: savedProof } = await db.from("daily_proofs")
      .select("xp_earned")
      .eq("id", proofId)
      .eq("user_id", user.id)
      .maybeSingle();

    return NextResponse.json({
      proofId,
      proofHash: serverHash,
      capturedAt,
      captureQualityPassed: true,
      xp: savedProof?.xp_earned ?? 50,
      isPublic,
      caption: caption.trim(),
      habitTitle,
      verdict: "Camera image quality passed. Your squad can vouch for this check-in.",
    });
  } catch {
    return NextResponse.json({ error: "Unexpected proof submission error." }, { status: 500 });
  }
}
