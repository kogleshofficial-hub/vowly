"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Camera, CheckCircle2, RefreshCw, SwitchCamera, X } from "lucide-react";

type Outcome = { verdict: string; confidence: number; xp: number; proofId: string; shareUrl?: string; error?: string };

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
    async function start() {
      try {
        stream.current?.getTracks().forEach((track) => track.stop());
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera capture requires a secure HTTPS connection and a supported browser.");
        const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 } }, audio: false });
        if (!active) { camera.getTracks().forEach((track) => track.stop()); return; }
        stream.current = camera;
        if (video.current) video.current.srcObject = camera;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Camera access unavailable. Allow permission and try again.");
      }
    }
    void start();
    return () => { active = false; stream.current?.getTracks().forEach((track) => track.stop()); };
  }, [facing]);

  async function capture() {
    if (!video.current || busy) return;
    setError("");
    setBusy(true);
    try {
      const camera = video.current;
      const canvas = document.createElement("canvas");
      canvas.width = camera.videoWidth;
      canvas.height = camera.videoHeight;
      if (!canvas.width || !canvas.height) throw new Error("Camera is still starting.");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image capture failed.");
      context.drawImage(camera, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not encode image.")), "image/jpeg", 0.78));
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const { data: member } = await db.from("squad_members").select("squad_id").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
      if (!member) throw new Error("Join a squad before submitting a check-in.");
      const path = `${member.squad_id}/${user.id}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await db.storage.from("proof-images").upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) throw uploadError;

      setScanning(true);
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      const response = await fetch("/api/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ squadId: member.squad_id, storagePath: path }) });
      const data = await response.json() as Outcome;
      if (!response.ok) throw new Error(data.error ?? "Check-in submission failed.");

      let shareUrl: string | undefined;
      const { data: token, error: shareError } = await db.rpc("create_proof_share_link", { p_proof_id: data.proofId });
      if (!shareError && typeof token === "string") shareUrl = `${window.location.origin}/share/${token}`;
      setResult({ ...data, shareUrl });
      stream.current?.getTracks().forEach((track) => track.stop());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit check-in.");
    } finally {
      setScanning(false);
      setBusy(false);
    }
  }

  async function copyShareLink() {
    if (!result?.shareUrl) return;
    try { await navigator.clipboard.writeText(result.shareUrl); }
    catch { setError("Could not copy the share link. Open the card and copy its URL from your browser."); }
  }

  return <main className="mx-auto flex min-h-screen max-w-md flex-col border-x border-zinc-800/80 px-5 pb-10">
    <header className="flex items-center justify-between py-6"><button onClick={() => router.back()} className="text-zinc-400" aria-label="Go back"><ArrowLeft /></button><span className="text-sm font-black tracking-[.2em]">VOWLY</span><button onClick={() => router.push("/dashboard")} className="text-zinc-400" aria-label="Close"><X /></button></header>
    <h1 className="text-2xl font-black">Show up for your vow.</h1>
    <p className="mt-2 text-sm text-zinc-500">Capture a fresh photo. It is stored privately for your squad.</p>
    <div className="relative mt-6 aspect-[3/4] overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950">
      {result ? <div className="flex h-full flex-col items-center justify-center p-7 text-center"><CheckCircle2 size={52} className="text-lime" /><p className="mt-5 text-xs font-bold tracking-widest text-lime">CHECK-IN RECORDED</p><h2 className="mt-3 text-3xl font-black">+{result.xp} XP</h2><p className="mt-3 text-sm leading-6 text-zinc-400">{result.verdict}</p>{result.xp > 0 && <p className="mt-3 text-xs text-zinc-500">AI relevance assessment: {Math.round(result.confidence * 100)}% confidence. This does not prove the activity occurred.</p>}</div> :
        <><video ref={video} autoPlay playsInline muted className="h-full w-full object-cover" />{scanning && <div className="absolute inset-0 flex items-center justify-center bg-black/65"><div className="scan-line absolute left-0 right-0 top-0 h-1 bg-lime shadow-[0_0_20px_#a3e635]" /><div className="text-center"><RefreshCw className="mx-auto animate-spin text-lime" size={30} /><p className="mt-4 text-xs font-bold tracking-widest">CHECK-IN ASSESSMENT</p></div></div>}</>}
    </div>
    {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 p-3 text-sm text-red-300">{error}</p>}
    {result ? <div className="mt-6 space-y-3">
      {result.shareUrl ? <><Link href={result.shareUrl} className="block w-full rounded-2xl bg-lime py-4 text-center font-bold text-ink">Open share card</Link><button onClick={copyShareLink} className="w-full rounded-2xl border border-zinc-700 py-3 text-sm font-semibold">Copy public share link</button></> : <p className="rounded-xl border border-zinc-800 p-3 text-xs text-zinc-400">Your check-in is saved. Public card links are temporarily unavailable.</p>}
      <button onClick={() => router.replace("/dashboard")} className="w-full rounded-2xl border border-zinc-700 py-3 font-semibold">Back to squad</button>
    </div> : <div className="mt-5 flex gap-3">
      <button onClick={() => setFacing((value) => value === "user" ? "environment" : "user")} className="rounded-xl border border-zinc-700 px-4 text-zinc-300" aria-label="Switch camera"><SwitchCamera /></button>
      <button disabled={busy} onClick={capture} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-lime py-4 font-bold text-ink disabled:opacity-50"><Camera size={18} />{busy ? "Submitting…" : "Capture check-in"}</button>
    </div>}
    <p className="mt-4 text-center text-[11px] leading-5 text-zinc-600">Camera capture only. An image assessment cannot confirm that an activity occurred or that a photo is authentic. Avoid capturing faces or sensitive documents.</p>
  </main>;
}
