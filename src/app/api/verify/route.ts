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
  proofHash: z.string().regex(/^[a-f0-9]{64}$/i),
  capturedAt: z.string().datetime({ offset: true })
});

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

    const { squadId, storagePath, proofHash, capturedAt } = parsed.data;
    const expectedPath = new RegExp(`^${squadId}/${user.id}/${UUID}\\.jpg$`, "i");
    if (!expectedPath.test(storagePath)) {
      return NextResponse.json({ error: "The proof image path is not valid for this account." }, { status: 400 });
    }

    const capturedTime = new Date(capturedAt).getTime();
    const now = Date.now();
    if (!Number.isFinite(capturedTime) || capturedTime > now + 30_000 || now - capturedTime > 5 * 60_000) {
      return NextResponse.json({ error: "The camera capture expired. Take a new live photo." }, { status: 400 });
    }

    // A preflight check avoids decoding an image when this account already submitted today.
    const { data: member, error: memberError } = await db.from("squad_members")
      .select("id")
      .eq("squad_id", squadId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (memberError) return NextResponse.json({ error: "Could not confirm squad membership." }, { status: 400 });
    if (!member) return NextResponse.json({ error: "An active squad membership is required." }, { status: 403 });

    const today = new Date().toISOString().slice(0, 10);
    const { data: existingProof, error: existingError } = await db.from("daily_proofs")
      .select("id")
      .eq("squad_id", squadId)
      .eq("user_id", user.id)
      .eq("proof_date", today)
      .maybeSingle();

    if (existingError) return NextResponse.json({ error: "Could not check today's submission." }, { status: 400 });
    if (existingProof) return NextResponse.json({ error: "Today's check-in is already recorded." }, { status: 409 });

    const { data: signed, error: signedError } = await db.storage.from("proof-images").createSignedUrl(storagePath, 90);
    if (signedError || !signed) {
      return NextResponse.json({ error: "The private proof image could not be read." }, { status: 400 });
    }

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

    // Re-decode and analyze the stored bytes on the server as a second quality gate.
    // This is a local image check and makes no external model/API request.
    let pixelQuality: ReturnType<typeof analyzePixelBuffer> | null = null;
    try {
      const decoded = decodeJpeg(Buffer.from(imageBytes), {
        useTArray: true,
        formatAsRGBA: true,
        tolerantDecoding: false,
        maxResolutionInMP: 8,
        maxMemoryUsageInMB: 96
      });
      if (decoded.width < 240 || decoded.height < 240) {
        return NextResponse.json({ error: "The camera image is too small. Use a higher-resolution camera." }, { status: 422 });
      }
      pixelQuality = analyzePixelBuffer(decoded.data, decoded.width, decoded.height);
    } catch {
      return NextResponse.json({ error: "The JPEG could not be decoded. Please retake the camera photo." }, { status: 415 });
    }

    if (!pixelQuality || !pixelQuality.passed) {
      return NextResponse.json({
        error: pixelQuality.message ?? "The camera image did not pass the quality check."
      }, { status: 422 });
    }

    const { data: proofId, error: recordError } = await db.rpc("record_live_proof", {
      p_squad_id: squadId,
      p_storage_path: storagePath,
      p_proof_hash: serverHash,
      p_captured_at: capturedAt
    });

    if (recordError) {
      if (recordError.code === "23505") {
        return NextResponse.json({ error: "Today's check-in is already recorded." }, { status: 409 });
      }
      if (recordError.code === "42501") {
        return NextResponse.json({ error: "An active squad membership is required." }, { status: 403 });
      }
      return NextResponse.json({ error: "Could not record this proof." }, { status: 400 });
    }

    return NextResponse.json({
      proofId,
      proofHash: serverHash,
      capturedAt,
      captureQualityPassed: true,
      xp: 50,
      verdict: "Camera image quality passed. Your squad can vouch for this check-in."
    });
  } catch {
    return NextResponse.json({ error: "Unexpected proof submission error." }, { status: 500 });
  }
}
