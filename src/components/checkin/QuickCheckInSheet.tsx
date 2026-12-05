"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, ChevronDown, FileText, LoaderCircle, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { inspectLiveCameraFrame } from "@/lib/smartVerify";
import { AbsenceCheckInModal } from "@/components/commitment/AbsenceCheckInModal";

async function makePreview(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) throw new Error("Camera is still starting. Try again.");
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 120;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the private preview.");
  context.filter = "blur(7px)";
  const cropWidth = Math.min(video.videoWidth, video.videoHeight * 0.8);
  context.drawImage(video, (video.videoWidth - cropWidth) / 2, 0, cropWidth, video.videoHeight, 0, 0, 96, 120);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare the private preview.")), "image/jpeg", 0.5));
}

export function QuickCheckInSheet({
  squadId,
  habitTitle,
  alreadyCheckedIn,
  isPaused = false,
  defaultPublic = false,
  today,
}: {
  squadId: string;
  habitTitle: string;
  alreadyCheckedIn: boolean;
  isPaused?: boolean;
  defaultPublic?: boolean;
  today: string;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [isPublic, setIsPublic] = useState(defaultPublic);
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const openFromFocus = () => setOpen(true);
    window.addEventListener("vowly:open-checkin", openFromFocus);
    return () => window.removeEventListener("vowly:open-checkin", openFromFocus);
  }, []);

  useEffect(() => {
    if (!open) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      return;
    }
    let active = true;
    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera capture needs HTTPS and a supported browser.");
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setError("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Camera access is unavailable. Check browser permissions.");
      }
    }
    void startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function savePrivateHonorNote() {
    if (noteBusy || alreadyCheckedIn) return;
    setNoteBusy(true);
    setError("");
    setNoteSaved(false);
    try {
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const { error: noteError } = await db.from("daily_vow_notes").insert({
        user_id: user.id,
        squad_id: squadId,
        habit_title: habitTitle,
        proof_date: today,
        body: "I completed this vow today without a camera photo.",
      });
      if (noteError) throw noteError;
      setNoteSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The private note could not be saved.");
    } finally {
      setNoteBusy(false);
    }
  }

  async function capture() {
    if (!videoRef.current || busy || alreadyCheckedIn || isPaused) return;
    setBusy(true);
    setError("");
    try {
      const frame = await inspectLiveCameraFrame(videoRef.current);
      const preview = await makePreview(videoRef.current);
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const fileId = crypto.randomUUID();
      const storagePath = squadId + "/" + user.id + "/" + fileId + ".jpg";
      const previewPath = squadId + "/" + user.id + "/" + fileId + ".preview.jpg";
      const { error: uploadError } = await db.storage.from("proof-images").upload(storagePath, frame.blob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) throw uploadError;
      const { error: previewError } = await db.storage.from("proof-images").upload(previewPath, preview, { contentType: "image/jpeg", upsert: false });
      if (previewError) throw previewError;
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId,
          storagePath,
          previewPath,
          proofHash: frame.proofHash,
          capturedAt: frame.capturedAt,
          habitTitle,
          isPublic,
          caption: caption.trim(),
        }),
      });
      const result = await response.json() as { error?: string; proofId?: string; captureQualityPassed?: boolean; proofHash?: string };
      if (!response.ok) throw new Error(result.error || "Proof submission failed.");
      if (!result.proofId || !result.captureQualityPassed || result.proofHash !== frame.proofHash) {
        throw new Error("The server could not confirm this camera frame. Please retake it.");
      }
      const { data: updatedProfile } = await db.from("profiles")
        .select("current_streak")
        .eq("id", user.id)
        .maybeSingle();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setOpen(false);
      setCaption("");
      setIsPublic(defaultPublic);
      setToast(updatedProfile?.current_streak
        ? "Vow sealed · Day " + updatedProfile.current_streak + " streak alive"
        : "Vow sealed · Your check-in is saved");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit this proof.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={alreadyCheckedIn || isPaused}
        onClick={() => { setOpen(true); setError(""); setNoteSaved(false); setIsPublic(defaultPublic); }}
        className="tactile-button mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-xs font-extrabold text-white shadow-[0_1px_2px_rgba(17,19,21,.04),0_8px_24px_-12px_rgba(17,19,21,.08)] transition active:translate-y-[2px] active:border-b disabled:cursor-default disabled:border-[#15803D] disabled:bg-[#DCFCE7] disabled:text-[#15803D]"
      >
        {isPaused ? <><CheckCircle2 size={16} /> COMMITMENT PAUSED</> : alreadyCheckedIn ? <><CheckCircle2 size={16} /> CHECKED IN TODAY</> : <><Camera size={16} /> Snap &amp; Check In</>}
      </button>
      <AbsenceCheckInModal squadId={squadId} disabled={alreadyCheckedIn || isPaused} />
      {toast && <p role="status" className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-[95] w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 rounded-xl border border-[#15803D]/20 bg-[#DCFCE7] px-4 py-3 text-center text-[11px] font-bold text-[#166534] shadow-lg md:bottom-6">{toast}</p>}

      {open && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#111315]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy && !noteBusy) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="quick-checkin-title" className="max-h-[94svh] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] border border-[#111315]/10 bg-[#FAF9F6] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[#111315] shadow-2xl sm:rounded-[28px] sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9px] font-bold tracking-[.16em] text-[#A84123]">DAILY VOW · QUICK CAPTURE</p>
                <h2 id="quick-checkin-title" className="mt-1 text-lg font-extrabold">Show up for today.</h2>
              </div>
              <button type="button" aria-label="Close check-in" disabled={busy || noteBusy} onClick={() => setOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full border border-[#111315]/10 bg-white text-[#525866] disabled:opacity-40"><X size={17} /></button>
            </div>
            <p className="mt-1 text-[11px] text-[#525866]">{habitTitle}</p>
            <>
                <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-2xl bg-[#111315]">
                  <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
                  <div className="pointer-events-none absolute inset-3 rounded-xl border border-white/35" />
                  {busy && <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111315]/55 text-white backdrop-blur-sm"><LoaderCircle size={25} className="animate-spin" /><span className="mt-2 text-[10px] font-semibold">Verifying your live frame</span></div>}
                  {!busy && error && <div className="absolute inset-x-3 bottom-3 rounded-xl bg-[#111315]/75 px-3 py-2 text-[10px] text-white">{error}</div>}
                </div>
                <button type="button" disabled={busy} onClick={() => void capture()} className="tactile-button mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-xs font-extrabold text-white transition active:translate-y-[2px] active:border-b disabled:opacity-50">
                  <Camera size={16} /> {busy ? "Checking your proof..." : "Snap & Check In"}
                </button>
                <button type="button" onClick={() => setNoteOpen((value) => !value)} className="mt-3 flex w-full items-center justify-between rounded-xl border border-[#111315]/[0.08] bg-white px-3 py-3 text-left text-[10px] font-semibold text-[#525866]">
                  <span>+ Add a quick note or share setting</span><ChevronDown size={14} className={noteOpen ? "rotate-180 transition" : "transition"} />
                </button>
                {noteOpen && (
                  <div className="mt-2 space-y-3 rounded-xl bg-[#F2F0EB] p-3">
                    <label className="block text-[9px] font-bold tracking-[.12em] text-[#7E8591]">OPTIONAL NOTE
                      <input value={caption} onChange={(event) => setCaption(event.target.value.slice(0, 100))} maxLength={100} placeholder="A few words about today's effort" className="mt-1.5 w-full rounded-lg border border-[#111315]/10 bg-white px-3 py-2.5 text-xs text-[#111315] outline-none placeholder:text-[#7E8591]" />
                    </label>
                    <label className="flex items-center justify-between gap-3 text-[10px] font-medium text-[#525866]">
                      <span>Share this proof to Explore Public</span>
                      <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} className="h-4 w-4 accent-[#D95D39]" />
                    </label>
                  </div>
                )}
                <div className="mt-3 rounded-xl border border-[#D95D39]/15 bg-[#FDF3EF] p-3">
                  <div className="flex items-center gap-2"><FileText size={14} className="text-[#A84123]" /><p className="text-[10px] font-extrabold text-[#111315]">No photo? Save a private honor note.</p></div>
                  <p className="mt-1.5 text-[9px] leading-5 text-[#4E545F]">This saves a private reflection only. The current streak system requires verified camera proof, so a note does not seal a streak day.</p>
                  <button type="button" disabled={noteBusy || alreadyCheckedIn} onClick={() => void savePrivateHonorNote()} className="mt-2 flex min-h-9 items-center gap-2 rounded-lg border border-[#D95D39]/25 bg-white px-3 py-2 text-[9px] font-extrabold text-[#A84123] disabled:opacity-50">
                    {noteBusy ? <LoaderCircle size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                    {noteBusy ? "Saving privately" : noteSaved ? "Private note saved" : "1-Tap Honor Note · No Photo"}
                  </button>
                  {noteSaved && <p role="status" className="mt-2 text-[9px] font-semibold text-[#166534]">Saved privately. Your streak is unchanged.</p>}
                </div>
                <p className="mt-3 text-center text-[9px] leading-4 text-[#7E8591]">Camera checks confirm image quality and file integrity. They do not confirm that a habit happened.</p>
              </>
          </section>
        </div>
      )}
    </>
  );
}
