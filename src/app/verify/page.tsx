"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { inspectLiveCameraFrame, SmartVerifyError } from "@/lib/smartVerify";
import { ProofShareControls } from "@/components/proof-share-controls";
import { StreakShareModal } from "@/components/share/StreakShareModal";
import { ArrowLeft, Camera, CheckCircle2, Compass, LockKeyhole, RefreshCw, SwitchCamera, X } from "lucide-react";

type HabitOption = {
  key: string;
  squadId: string;
  title: string;
};

type ShareContext = {
  streak: number;
  habitTitle: string;
  squadName: string;
  multiplier: number;
};

type Outcome = {
  verdict: string;
  xp: number;
  proofId: string;
  proofHash: string;
  capturedAt: string;
  captureQualityPassed: boolean;
  isPublic: boolean;
  caption: string;
  habitTitle: string;
};

async function createBlurredPreview(video: HTMLVideoElement): Promise<Blob> {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  if (!sourceWidth || !sourceHeight) throw new Error("Camera is still starting. Try again in a moment.");

  const cropHeight = sourceHeight;
  const cropWidth = Math.min(sourceWidth, cropHeight * 0.8);
  const cropX = (sourceWidth - cropWidth) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 120;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the private preview.");

  context.filter = "blur(7px)";
  context.drawImage(video, cropX, 0, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  context.filter = "none";

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not prepare the private preview."));
    }, "image/jpeg", 0.5);
  });
}

export default function VerifyPage() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Outcome | null>(null);
  const [shareContext, setShareContext] = useState<ShareContext | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [habitOptions, setHabitOptions] = useState<HabitOption[]>([]);
  const [selectedHabitKey, setSelectedHabitKey] = useState("");
  const [postPublic, setPostPublic] = useState(false);
  const [caption, setCaption] = useState("");
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadProofSettings() {
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) {
        if (active) {
          setError("Please sign in again.");
          setLoadingSettings(false);
        }
        return;
      }

      const [preferencesResult, membershipsResult] = await Promise.all([
        db.from("profile_preferences").select("profile_visibility,primary_habit").eq("user_id", user.id).maybeSingle(),
        db.from("squad_members").select("squad_id,habit_title").eq("user_id", user.id).eq("status", "active").order("joined_at", { ascending: true }),
      ]);

      if (!active) return;
      if (membershipsResult.error) {
        setError("Could not load your squad habits. Refresh and try again.");
        setLoadingSettings(false);
        return;
      }

      const memberships = membershipsResult.data ?? [];
      const options: HabitOption[] = memberships.map((member, index) => ({
        key: String(index) + ":" + member.squad_id,
        squadId: member.squad_id,
        title: member.habit_title,
      }));

      const primaryHabit = preferencesResult.data?.primary_habit?.trim();
      if (primaryHabit && memberships[0] && !options.some((option) => option.title.toLowerCase() === primaryHabit.toLowerCase())) {
        options.push({
          key: "primary:" + memberships[0].squad_id,
          squadId: memberships[0].squad_id,
          title: primaryHabit,
        });
      }

      setHabitOptions(options);
      setSelectedHabitKey(options[0]?.key ?? "");
      setPostPublic(Boolean(preferencesResult.data?.profile_visibility));
      if (options.length === 0) setError("Join an active squad before submitting a daily proof.");
      setLoadingSettings(false);
    }

    void loadProofSettings();
    return () => {
      active = false;
    };
  }, []);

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
          audio: false,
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
    const selectedHabit = habitOptions.find((option) => option.key === selectedHabitKey);
    if (!selectedHabit) {
      setError("Choose a saved habit before taking your proof.");
      return;
    }

    setError("");
    setBusy(true);

    try {
      const frame = await inspectLiveCameraFrame(video.current);
      const previewBlob = await createBlurredPreview(video.current);
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

      const fileId = crypto.randomUUID();
      const path = selectedHabit.squadId + "/" + user.id + "/" + fileId + ".jpg";
      const previewPath = selectedHabit.squadId + "/" + user.id + "/" + fileId + ".preview.jpg";

      const { error: uploadError } = await db.storage.from("proof-images").upload(path, frame.blob, {
        contentType: "image/jpeg",
        upsert: false,
      });
      if (uploadError) throw uploadError;

      const { error: previewUploadError } = await db.storage.from("proof-images").upload(previewPath, previewBlob, {
        contentType: "image/jpeg",
        upsert: false,
      });
      if (previewUploadError) throw previewUploadError;

      setScanning(true);
      await new Promise((resolve) => window.setTimeout(resolve, 1500));

      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: selectedHabit.squadId,
          storagePath: path,
          previewPath,
          proofHash: frame.proofHash,
          capturedAt: frame.capturedAt,
          habitTitle: selectedHabit.title,
          isPublic: postPublic,
          caption: caption.trim(),
        }),
      });

      const data = await response.json() as Outcome & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Proof submission failed.");
      if (!data.captureQualityPassed || data.proofHash !== frame.proofHash) {
        throw new Error("The server could not confirm the camera image integrity check. Please retake it.");
      }

      const [{ data: squadDetails }, { data: profileDetails }] = await Promise.all([
        db.from("squads").select("name,multiplier").eq("id", selectedHabit.squadId).maybeSingle(),
        db.from("profiles").select("current_streak").eq("id", user.id).maybeSingle(),
      ]);
      setShareContext({
        streak: profileDetails?.current_streak ?? 1,
        habitTitle: selectedHabit.title,
        squadName: squadDetails?.name || "My VOWLY squad",
        multiplier: Number(squadDetails?.multiplier ?? 1),
      });
      setResult(data);
      router.refresh();
      stream.current?.getTracks().forEach((track) => track.stop());
    } catch (cause) {
      setError(cause instanceof SmartVerifyError || cause instanceof Error
        ? cause.message
        : "Could not submit this proof.");
    } finally {
      setScanning(false);
      setBusy(false);
    }
  }

  const captureTime = result && mounted
    ? new Date(result.capturedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : " ";
  const selectedHabit = habitOptions.find((option) => option.key === selectedHabitKey);

  return (
    <main className="mx-auto flex min-h-[calc(100vh-8rem)] w-full max-w-[620px] flex-col pb-24">
      <header className="flex items-center justify-between pb-5 pt-1">
        <button type="button" onClick={() => router.back()} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] text-zinc-400" aria-label="Go back"><ArrowLeft size={17} /></button>
        <span className="text-sm font-black tracking-[.2em]">VOWLY</span>
        <button type="button" onClick={() => router.push("/dashboard")} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] text-zinc-400" aria-label="Close"><X size={17} /></button>
      </header>

      <div>
        <p className="text-[10px] font-black tracking-[.2em] text-lime">DAILY PROOF CAPTURE</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Show up for your vow.</h1>
        <p className="mt-2 text-xs leading-5 text-zinc-500">A fresh camera frame is checked on this device and on VOWLY servers. No external AI key is used.</p>
      </div>

      {!result && (
        <div className="mt-5 space-y-3">
          <label className="block rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <span className="block text-[10px] font-bold tracking-[.16em] text-zinc-500">YOUR DAILY HABIT</span>
            <select
              value={selectedHabitKey}
              onChange={(event) => setSelectedHabitKey(event.target.value)}
              disabled={loadingSettings || habitOptions.length === 0 || busy}
              className="mt-2 w-full rounded-xl border border-white/[0.08] bg-[#09090B] px-3 py-3 text-sm font-semibold text-white outline-none focus:border-lime/40 disabled:opacity-50"
            >
              {habitOptions.length === 0 && <option value="">No saved squad habit found</option>}
              {habitOptions.map((option) => <option key={option.key} value={option.key}>{option.title}</option>)}
            </select>
            {selectedHabit && <span className="mt-2 block text-[10px] text-zinc-600">Your selected habit will be attached to this proof.</span>}
          </label>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold">Post to Explore Public Feed</p>
                <p className="mt-1 text-[11px] leading-5 text-zinc-500">Share your verified proof card with the global VOWLY community.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={postPublic}
                onClick={() => setPostPublic((value) => !value)}
                disabled={busy || loadingSettings}
                className={"relative h-8 w-[58px] shrink-0 rounded-full border transition " + (postPublic ? "border-lime/50 bg-lime/20" : "border-white/15 bg-white/[0.05]")}
              >
                <span className={"absolute top-[3px] flex h-6 w-6 items-center justify-center rounded-full transition-all " + (postPublic ? "left-[29px] bg-lime text-black" : "left-[3px] bg-zinc-500 text-white")}>{postPublic ? <CheckCircle2 size={14} /> : <LockKeyhole size={13} />}</span>
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3">
              <span className="text-[9px] font-bold tracking-[.16em] text-zinc-500">PUBLIC FEED VISIBILITY</span>
              <span className={"rounded-full px-2.5 py-1 text-[9px] font-black tracking-wider " + (postPublic ? "bg-lime/10 text-lime" : "bg-white/[0.06] text-zinc-400")}>{postPublic ? "ON" : "OFF"}</span>
            </div>
          </div>

          <label className="block rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <span className="block text-[10px] font-bold tracking-[.16em] text-zinc-500">CAPTION / NOTE <span className="font-normal tracking-normal text-zinc-600">OPTIONAL</span></span>
            <input
              value={caption}
              onChange={(event) => setCaption(event.target.value.slice(0, 100))}
              maxLength={100}
              placeholder="Day 1 · 5AM wake up locked in"
              className="mt-2 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
            />
            <span className="mt-2 block text-right text-[10px] tabular-nums text-zinc-600">{caption.length}/100</span>
          </label>
        </div>
      )}

      <div className="relative mt-5 aspect-[4/5] w-full overflow-hidden rounded-[26px] border border-white/[0.09] bg-zinc-950 shadow-card-float">
        {result ? (
          <div className="flex h-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(163,230,53,.16),transparent_45%),#09090B] p-7 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full border border-lime/25 bg-lime/10 text-lime"><CheckCircle2 size={34} /></span>
            <p className="mt-5 text-[10px] font-black tracking-[.2em] text-lime">CAPTURE QUALITY PASSED</p>
            <h2 className="mt-2 text-4xl font-black tabular-nums">+{result.xp} XP</h2>
            {shareContext && <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-amber/20 bg-amber/[0.07] px-3 py-1.5 text-[11px] font-semibold text-amber"><span aria-hidden="true">🔥</span> {shareContext.streak} day streak</p>}
            <p className="mt-2 text-sm text-zinc-300">Live capture received · {captureTime}</p>
            <span className={"mt-4 rounded-full border px-3 py-1.5 text-[9px] font-black tracking-wider " + (result.isPublic ? "border-lime/25 bg-lime/10 text-lime" : "border-white/10 bg-white/[0.04] text-zinc-400")}>{result.isPublic ? "POSTED TO EXPLORE PUBLIC" : "SQUAD ONLY"}</span>
            {result.caption && <p className="mt-3 text-xs text-zinc-400">{result.caption}</p>}
            <p className="mt-4 max-w-full break-all text-[9px] text-zinc-600">SHA-256 · {result.proofHash}</p>
            <p className="mt-3 text-[10px] leading-5 text-zinc-500">{result.verdict}</p>
          </div>
        ) : (
          <>
            <video ref={video} autoPlay playsInline muted className="h-full w-full object-cover" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-4 z-10"><span className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-2 border-t-2 border-lime/80" /><span className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-2 border-t-2 border-lime/80" /><span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-2 border-l-2 border-lime/80" /><span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-2 border-r-2 border-lime/80" /></div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 to-transparent px-4 pb-4 pt-12 text-[9px] font-bold tracking-[.15em] text-white/65">
              <span>LIVE CAMERA</span>
              <span>4:5 CAPTURE</span>
            </div>
            {scanning && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                <div className="scan-line absolute left-0 right-0 top-0 h-1 bg-lime shadow-[0_0_20px_#a3e635]" />
                <div className="text-center">
                  <RefreshCw className="mx-auto animate-spin text-lime" size={30} />
                  <p className="mt-4 text-xs font-bold tracking-widest">PIXEL ANALYSIS & HASH CHECK</p>
                  <p className="mt-1 text-[10px] text-white/55">Creating your proof card</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/[0.05] p-3 text-xs text-red-300">{error}</p>}

      {result ? (
        <div className="mt-5 space-y-3">
          {shareContext && <StreakShareModal proofId={result.proofId} {...shareContext} />}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <p className="text-sm font-semibold">Your proof card is saved</p>
            <p className="mt-1 text-[11px] leading-5 text-zinc-500">{result.isPublic ? "Your post is now available in Explore Public and your Home Feed." : "Your check-in is now available in your Home Feed and squad."}</p>
            <div className="mt-4"><ProofShareControls proofId={result.proofId} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/dashboard" className="flex items-center justify-center gap-2 rounded-xl border border-white/10 py-3 text-xs font-bold text-white"><ArrowLeft size={14} /> Home Feed</Link>
            <Link href="/explore" className="flex items-center justify-center gap-2 rounded-xl bg-lime py-3 text-xs font-extrabold text-black"><Compass size={14} /> Explore Public</Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={() => setFacing((value) => value === "user" ? "environment" : "user")} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-zinc-300" aria-label="Switch camera"><SwitchCamera size={20} /></button>
          <button type="button" disabled={busy || loadingSettings || habitOptions.length === 0} onClick={() => void capture()} className="btn-primary flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl py-4 text-sm disabled:opacity-50">
            <Camera size={18} />{busy ? "Verifying vow..." : "Verify Vow"}
          </button>
        </div>
      )}

      <p className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-zinc-600"><LockKeyhole size={13} className="mt-0.5 shrink-0" />Your original photo stays private to your squad unless you turn public sharing on. A separate low-resolution blurred preview is used for locked squad stories. Camera checks confirm image quality and file integrity, not that the habit itself happened.</p>
      {loadingSettings && <p className="mt-3 text-center text-[10px] text-zinc-600">Loading your saved habit and privacy preference...</p>}
    </main>
  );
}
