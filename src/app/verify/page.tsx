"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { inspectProofFrame, ProofFrameError } from "@/lib/proofVerifier";
import { ProofShareControls } from "@/components/proof-share-controls";
import { ArrowLeft, Camera, CheckCircle2, RefreshCw, SwitchCamera, X } from "lucide-react";

type Outcome = {
  verdict: string;
  xp: number;
  proofId: string;
  proofHash: string;
  capturedAt: string;
};

export default function VerifyPage() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Outcome | null>(null);
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function startCamera() {
      try {
        stream.current?.getTracks().forEach((track) => track.stop());
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera capture requires HTTPS and a supported browser.");
        }

        const camera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false
        });

        if (!active) {
          camera.getTracks().forEach((track) => track.stop());
          return;
        }

        stream.current = camera;
        if (video.current) {
          video.current.srcObject = camera;
          await video.current.play().catch(() => undefined);
        }
        setError("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Camera access is unavailable. Check browser permissions.");
      }
    }

    void startCamera();
    return () => {
      active = false;
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [facing]);

  async function capture() {
    if (!video.current || busy) return;
    setError("");
    setBusy(true);

    try {
      const frame = await inspectProofFrame(video.current);
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

      const { data: member, error: memberError } = await db.from("squad_members")
        .select("squad_id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();

      if (memberError) throw memberError;
      if (!member) throw new Error("Join a squad before submitting a check-in.");

      const path = `${member.squad_id}/${user.id}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await db.storage.from("proof-images").upload(path, frame.blob, {
        contentType: "image/jpeg",
        upsert: false
      });
      if (uploadError) throw uploadError;

      setScanning(true);
      await new Promise((resolve) => window.setTimeout(resolve, 1500));

      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: member.squad_id,
          storagePath: path,
          proofHash: frame.proofHash,
          capturedAt: frame.capturedAt
        })
      });

      const data = await response.json() as Outcome & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Proof submission failed.");

      setResult(data);
      stream.current?.getTracks().forEach((track) => track.stop());
    } catch (cause) {
      setError(cause instanceof ProofFrameError || cause instanceof Error
        ? cause.message
        : "Could not submit this proof.");
    } finally {
      setScanning(false);
      setBusy(false);
    }
  }

  const capturedLabel = result ? new Date(result.capturedAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "medium"
  }) : "";

  return <main className="mx-auto flex min-h-screen max-w-md flex-col border-x border-zinc-800/80 px-5 pb-10">
    <header className="flex items-center justify-between py-6">
      <button onClick={() => router.back()} className="text-zinc-400" aria-label="Go back"><ArrowLeft /></button>
      <span className="text-sm font-black tracking-[.2em]">VOWLY</span>
      <button onClick={() => router.push("/dashboard")} className="text-zinc-400" aria-label="Close"><X /></button>
    </header>

    <h1 className="text-2xl font-black">Show up for your vow.</h1>
    <p className="mt-2 text-sm text-zinc-500">Capture a fresh camera frame. Image quality is checked in your browser before upload.</p>

    <div className="relative mt-6 aspect-[3/4] overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950">
      {result ? (
        <div className="flex h-full flex-col items-center justify-center p-7 text-center">
          <CheckCircle2 size={52} className="text-lime" />
          <p className="mt-5 text-xs font-bold tracking-widest text-lime">VERIFIED LIVE</p>
          <h2 className="mt-3 text-3xl font-black">+{result.xp} XP</h2>
          <p className="mt-3 text-sm text-zinc-300">Verified Live · {capturedLabel}</p>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Your camera frame passed local image-quality checks and its SHA-256 hash matched the uploaded file.</p>
          <span className="mt-4 rounded-full border border-lime/20 bg-lime/10 px-3 py-1.5 text-[10px] font-bold tracking-wide text-lime">AWAITING PEER VOUCH</span>
          <p className="mt-3 break-all text-[9px] text-zinc-600">SHA-256 · {result.proofHash}</p>
        </div>
      ) : (
        <>
          <video ref={video} autoPlay playsInline muted className="h-full w-full object-cover" />
          {scanning && <div className="absolute inset-0 flex items-center justify-center bg-black/65">
            <div className="scan-line absolute left-0 right-0 top-0 h-1 bg-lime shadow-[0_0_20px_#a3e635]" />
            <div className="text-center">
              <RefreshCw className="mx-auto animate-spin text-lime" size={30} />
              <p className="mt-4 text-xs font-bold tracking-widest">CHECKING PROOF HASH</p>
            </div>
          </div>}
        </>
      )}
    </div>

    {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 p-3 text-sm text-red-300">{error}</p>}

    {result ? <div className="mt-6 space-y-3">
      <div className="rounded-2xl border border-zinc-800 p-4">
        <p className="text-sm font-semibold">Share your check-in</p>
        <p className="mt-1 text-xs leading-5 text-zinc-500">Public sharing stays off unless you explicitly create a link.</p>
        <ProofShareControls proofId={result.proofId} />
      </div>
      <button onClick={() => router.replace("/dashboard")} className="w-full rounded-2xl border border-zinc-700 py-3 font-semibold">Back to squad</button>
    </div> : <div className="mt-5 flex gap-3">
      <button onClick={() => setFacing((value) => value === "user" ? "environment" : "user")} className="rounded-xl border border-zinc-700 px-4 text-zinc-300" aria-label="Switch camera"><SwitchCamera /></button>
      <button disabled={busy} onClick={capture} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-lime py-4 font-bold text-ink disabled:opacity-50">
        <Camera size={18} />{busy ? "Submitting..." : "Capture live proof"}
      </button>
    </div>}

    <p className="mt-4 text-center text-[11px] leading-5 text-zinc-600">Live capture and image hashing establish that the uploaded bytes match the captured browser frame. They cannot independently prove the habit happened or prevent a determined user from manipulating their browser. Squad members provide the human witness.</p>
  </main>;
}
