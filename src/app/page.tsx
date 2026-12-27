"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  Clock3,
  HeartHandshake,
  LockKeyhole,
  MessageCircle,
  Moon,
  Sun,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

const SPRING = { type: "spring", stiffness: 400, damping: 30, mass: 0.8 } as const;
const FOCUS_LENGTH = 25 * 60;
const focusPresets = [25, 45, 60] as const;
const habitPlaceholders = ["06:15 AM Deep Work", "Read 20 pages before bed", "45 min Zone 2 Run"];

type MemberStatus = "sealed" | "open" | "focus" | "rest";
type SquadMember = {
  id: string;
  name: string;
  initials: string;
  role: string;
  status: MemberStatus;
  detail: string;
};

type Reaction = {
  id: number;
  emoji: string;
  x: number;
  y: number;
  dx: number;
};

const squad: SquadMember[] = [
  {
    id: "maya",
    name: "Maya",
    initials: "M",
    role: "SEALED · 05:48 AM",
    status: "sealed",
    detail: "Morning deep work is sealed. Her proof stays inside this private squad.",
  },
  {
    id: "you",
    name: "You",
    initials: "Y",
    role: "Your turn",
    status: "open",
    detail: "Your proof window is open. Capture a local preview when you are ready; your personal streak remains independent.",
  },
  {
    id: "iman",
    name: "Iman",
    initials: "I",
    role: "Focus block live",
    status: "focus",
    detail: "A focus block is running, with 14 minutes left. The squad can see the focus state without seeing a missed-day alert.",
  },
  {
    id: "private",
    name: "Member 04",
    initials: "•",
    role: "Private status",
    status: "rest",
    detail: "Private rest day. No reason is requested, exposed, or broadcast.",
  },
];

const milestones = [
  {
    day: 1,
    number: "01",
    title: "The Pact",
    label: "One clear promise",
    detail: "Choose one habit, invite your people, and make the first promise small enough to keep.",
    signal: "A promise has a place to begin.",
    metric: "ONE PROMISE",
  },
  {
    day: 7,
    number: "07",
    title: "First Rhythm",
    label: "A week of returns",
    detail: "Seven days give you a first honest pattern: what helped, what interrupted you, and how you returned.",
    signal: "Your first rhythm becomes visible.",
    metric: "FIRST RHYTHM",
  },
  {
    day: 30,
    number: "30",
    title: "Steady Rhythm",
    label: "Consistency you can see",
    detail: "A month of check-ins creates a useful record without pretending every day feels effortless.",
    signal: "Small actions start to add up.",
    metric: "STEADY RHYTHM",
  },
  {
    day: 90,
    number: "90",
    title: "Longer View",
    label: "A record you earned",
    detail: "Zoom out and review the pattern you built. Your history belongs to you, not a public scoreboard.",
    signal: "A longer view, built one return at a time.",
    metric: "90-DAY ARC",
  },
];

function formatClock(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

function formatTimer(value: number) {
  const minutes = Math.floor(value / 60).toString().padStart(2, "0");
  const seconds = (value % 60).toString().padStart(2, "0");
  return minutes + ":" + seconds;
}

function VowlyMark({ size = 34 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" aria-hidden="true">
      <path d="M24 3.5 41 10v12.2c0 10.4-6.8 17.5-17 22.3C13.8 39.7 7 32.6 7 22.2V10L24 3.5Z" stroke="#10B981" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="m13.5 24.2 7.1 7.1L35 16.8" stroke="#34D399" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Halo({ status, initials, selected }: { status: MemberStatus; initials: string; selected: boolean }) {
  return (
    <span className={"oled-halo " + status + (selected ? " selected" : "")}>
      <span>{initials}</span>
    </span>
  );
}

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [habitInput, setHabitInput] = useState("");
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [vowModalOpen, setVowModalOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [clock, setClock] = useState("06:15:00 AM");
  const [checkedIn, setCheckedIn] = useState(false);
  const [sealClock, setSealClock] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedFrame, setCapturedFrame] = useState("");
  const [flash, setFlash] = useState(false);
  const [selectedMember, setSelectedMember] = useState("you");
  const [scrub, setScrub] = useState(100);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [buddyReply, setBuddyReply] = useState<"back" | "rest" | "">("");
  const [mayaReaction, setMayaReaction] = useState("");
  const [timerPreset, setTimerPreset] = useState<number>(25);
  const [timerSeconds, setTimerSeconds] = useState(FOCUS_LENGTH);
  const [timerRunning, setTimerRunning] = useState(false);
  const [teammateRestDay, setTeammateRestDay] = useState(false);
  const [shieldEnabled, setShieldEnabled] = useState(true);
  const [milestoneDay, setMilestoneDay] = useState(1);
  const [selectedProofDay, setSelectedProofDay] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const destination = authenticated ? "/dashboard" : "/auth";
  const activeMemberBase = squad.find((member) => member.id === selectedMember) ?? squad[1];
  const activeMember = activeMemberBase.id === "you" && checkedIn ? { ...activeMemberBase, status: "sealed" as const } : activeMemberBase;
  const activeMilestone = milestones.find((item) => item.day === milestoneDay) ?? milestones[0];
  const timerProgress = ((timerPreset * 60 - timerSeconds) / (timerPreset * 60)) * 100;
  const displayedHabit = habitInput.trim() || "MORNING DEEP WORK";

  useEffect(() => {
    let active = true;
    const updateClock = () => {
      if (active) setClock(formatClock(new Date()));
    };
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    const db = createClient();
    void db.auth.getUser().then(({ data }) => {
      if (active) setAuthenticated(Boolean(data.user));
    }).catch(() => undefined);
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      if (active) setAuthenticated(Boolean(session?.user));
    });
    return () => {
      active = false;
      window.clearInterval(interval);
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (habitInput.trim()) return;
    const interval = window.setInterval(() => setPlaceholderIndex((current) => (current + 1) % habitPlaceholders.length), 3200);
    return () => window.clearInterval(interval);
  }, [habitInput]);

  useEffect(() => {
    if (!vowModalOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVowModalOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [vowModalOpen]);

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !cameraStreamRef.current) return;
    videoRef.current.srcObject = cameraStreamRef.current;
    void videoRef.current.play().catch(() => undefined);
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const timeout = window.setTimeout(() => {
      setTimerSeconds((current) => Math.max(0, current - 1));
      if (timerSeconds <= 1) setTimerRunning(false);
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [timerRunning, timerSeconds]);

  async function enableCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("This browser does not provide camera access. You can still try the local preview shutter.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError("Camera access was not granted. Nothing was recorded. You can still use the local preview.");
    }
  }

  function disableCamera() {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraActive(false);
  }

  function sealPreview() {
    if (!cameraActive || !videoRef.current || videoRef.current.videoWidth === 0) {
      setCameraError("Enable the live camera and wait for the preview before sealing. This frame is only a local preview and is never submitted.");
      return;
    }
    let frame = "";
    const video = videoRef.current;
    if (cameraActive && video && video.videoWidth > 0 && video.videoHeight > 0) {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frame = canvas.toDataURL("image/jpeg", 0.88);
      }
    }
    if (!frame) {
      setCameraError("The camera frame was not ready. Try again when the preview is visible.");
      return;
    }
    setCapturedFrame(frame);
    setSealClock(formatClock(new Date()));
    setCheckedIn(true);
    setScrub(100);
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraActive(false);
    setCameraError("");
    navigator.vibrate?.(25);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
  }

  function resetPreview() {
    setCheckedIn(false);
    setCapturedFrame("");
    setSealClock("");
    setScrub(100);
    setReactions([]);
  }

  function spawnReaction(clientX: number, clientY: number, element: HTMLDivElement) {
    if (!checkedIn) return;
    const bounds = element.getBoundingClientRect();
    const emojis = ["🔥", "⚡", "🫡"];
    const reaction: Reaction = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      emoji: emojis[Math.floor(Math.random() * emojis.length)],
      x: clientX - bounds.left,
      y: clientY - bounds.top,
      dx: Math.round((Math.random() - 0.5) * 90),
    };
    setReactions((current) => [...current, reaction]);
    window.setTimeout(() => {
      setReactions((current) => current.filter((item) => item.id !== reaction.id));
    }, 1050);
  }

  function addReaction(event: MouseEvent<HTMLDivElement>) {
    spawnReaction(event.clientX, event.clientY, event.currentTarget);
  }

  function simulateRestDay() {
    setTeammateRestDay(true);
    setShieldEnabled(true);
  }

  function lockVow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = habitInput.trim() || "MORNING DEEP WORK";
    setHabitInput(title);
    setVowModalOpen(true);
  }

  return (
    <main className="vowly-oled min-h-screen overflow-x-hidden" data-theme={theme}>
      <div className="oled-ambient oled-ambient-one" aria-hidden="true" />
      <div className="oled-ambient oled-ambient-two" aria-hidden="true" />

      <header className="oled-header sticky top-0 z-50">
        <div className="mx-auto flex h-[64px] max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-7">
          <Link href="/" aria-label="VOWLY home" className="flex shrink-0 items-center gap-2.5">
            <VowlyMark />
            <span className="oled-wordmark">VOWLY</span>
            <span className="oled-live-pill hidden lg:inline-flex"><span /> PRIVATE 2–4 SQUADS</span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            <motion.a href="#method" whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-nav-link">Method</motion.a>
            <motion.a href="#viewfinder" whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-nav-link">Squad Viewfinder</motion.a>
            <motion.a href="#focus-room" whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-nav-link">Focus Room</motion.a>
            <motion.a href="#arc" whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-nav-link">90-Day Arc</motion.a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")} className="oled-theme-toggle" aria-label={"Switch to " + (theme === "dark" ? "light" : "dark") + " mode"} title={"Switch to " + (theme === "dark" ? "light" : "dark") + " mode"}>{theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}</button>
            <Link href="/auth" className="oled-signin">Sign In</Link>
            <motion.a href={destination} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-button oled-button-primary oled-header-cta">
              <span className="hidden sm:inline">Start a Free Vow</span>
              <span className="sm:hidden">Start Vow</span>
              <ArrowUpRight size={15} />
            </motion.a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-4 sm:px-7">
        <section className="oled-hero grid items-center gap-12 pb-20 pt-14 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-20">
          <div className="relative z-10 lg:col-span-5">
            <div className="oled-eyebrow"><span className="oled-eyebrow-dot" /> ZERO ADS <i /> ZERO PAYWALLS <i /> INVITE-ONLY SQUADS</div>
            <h1 className="oled-hero-title mt-7">
              Your habits need a <span>witness.</span>
            </h1>
            <p className="oled-hero-copy mt-6">
              Keep the promise. Never quit alone. Form a private 2 to 4 person squad, snap live visual proof daily, and protect your personal streak even if a teammate takes a rest day.
            </p>
            <form onSubmit={lockVow} className="oled-pact-creator mt-8">
              <label htmlFor="vowly-habit-input" className="oled-overline">START WITH ONE CLEAR PROMISE</label>
              <div className="oled-pact-input-row mt-3">
                <input id="vowly-habit-input" value={habitInput} onChange={(event) => setHabitInput(event.target.value)} maxLength={72} placeholder={habitPlaceholders[placeholderIndex]} aria-label="Name the habit you want to commit to" />
                <button type="submit" className="oled-lock-button">Lock My Vow <ArrowRight size={15} /></button>
              </div>
              <p className="oled-creator-note">Your vow appears in the live preview first. Sign in only when you are ready to save it.</p>
            </form>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <span className="oled-trust"><Check size={14} /> Zero ads</span>
              <span className="oled-trust"><Check size={14} /> Zero paywalls</span>
              <span className="oled-trust"><LockKeyhole size={13} /> Invite-only squads</span>
            </div>
            <div className="oled-hero-foot mt-9">
              <span className="oled-hero-foot-mark"><ShieldCheck size={16} /></span>
              <p>Your progress is personal. Your squad is small. Your off-days stay yours.</p>
            </div>
          </div>

          <div className="relative lg:col-span-7" id="viewfinder">
            <div className="oled-card-glow" aria-hidden="true" />
            <motion.section
              aria-label="Interactive VOWLY Live Pact Card preview"
              className="oled-pact-card relative"
              whileHover={{ y: -2 }}
              transition={SPRING}
            >
              <div className="oled-pact-head">
                <div>
                  <div className="oled-overline"><span className="oled-status-dot" /> PRIVATE PACT <span className="oled-separator">/</span> INTERACTIVE PREVIEW</div>
                  <h2 className="oled-card-title mt-2">{displayedHabit.toUpperCase()}</h2>
                  <p className="oled-subline mt-1">DAY {checkedIn ? "15" : "14"} <span>·</span> KEEP SHOWING UP</p>
                </div>
                <div className="oled-clock-box">
                  <span>LOCAL TIME · MYT</span>
                  <strong>{clock}</strong>
                </div>
              </div>

              <div className="oled-squad-block mt-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="oled-overline">SQUAD HALO RAIL</span>
                    <p className="oled-body-strong mt-1">A small circle. A steady rhythm.</p>
                  </div>
                  <span className="oled-count-pill"><strong>3</strong> / 4 <span>ACTIVE</span></span>
                </div>

                <div className="oled-halo-rail mt-4" aria-label="Preview squad members. Select a member to inspect their status.">
                  {squad.map((member) => {
                    const memberStatus: MemberStatus = member.id === "you" && checkedIn ? "sealed" : member.status;
                    return (
                    <motion.button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedMember(member.id)}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING}
                      aria-label={"Inspect " + member.name + ", " + memberStatus + " status"}
                      aria-pressed={selectedMember === member.id}
                      className={"oled-member-button" + (selectedMember === member.id ? " active" : "")}
                    >
                      <Halo status={memberStatus} initials={member.initials} selected={selectedMember === member.id} />
                      <span className="oled-member-name">{member.name}</span>
                      <span className={"oled-member-state " + memberStatus}>{memberStatus === "sealed" ? (member.id === "maya" ? "05:48 AM" : "SEALED") : memberStatus === "open" ? "YOUR TURN" : memberStatus === "focus" ? "14M LEFT" : "REST · PRIVATE"}</span>
                    </motion.button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeMember.id}
                    className="oled-member-inspect mt-3"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.16 }}
                  >
                    <div className="oled-member-inspect-icon"><ShieldCheck size={14} /></div>
                    <div className="min-w-0">
                      <p className="oled-inspect-title">{activeMember.name} <span>· {activeMember.role}</span></p>
                      <p className="oled-inspect-copy">{activeMember.detail}</p>
                    </div>
                    {activeMember.id === "maya" ? <div className="oled-quick-reactions" aria-label="Send Maya a quick reaction preview">{["🔥", "🫡", "👏"].map((emoji) => <button key={emoji} type="button" onClick={() => setMayaReaction(emoji)} aria-label={"React with " + emoji} aria-pressed={mayaReaction === emoji}>{emoji}</button>)}{mayaReaction ? <span>PREVIEW SENT</span> : null}</div> : null}
                    <span className={"oled-inspect-dot " + activeMember.status} />
                  </motion.div>
                </AnimatePresence>
              </div>

              <div
                className={"oled-viewfinder mt-5" + (checkedIn ? " sealed" : "")}
                onClick={addReaction}
                onKeyDown={(event) => {
                  if (checkedIn && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    spawnReaction(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, event.currentTarget);
                  }
                }}
                role={checkedIn ? "button" : undefined}
                tabIndex={checkedIn ? 0 : undefined}
                aria-label={checkedIn ? "Sealed proof preview. Tap to send a reaction." : "Proof viewfinder preview"}
              >
                <video ref={videoRef} className={"oled-camera-video" + (cameraActive && !capturedFrame ? " visible" : "")} playsInline muted aria-label="Optional live camera preview" />
                {capturedFrame ? (
                  // A one-use camera frame held only in memory; Next Image optimisation is not useful here.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={capturedFrame} alt="Locally captured VOWLY preview frame" className="oled-captured-image" />
                ) : null}
                <div className="oled-viewfinder-grid" aria-hidden="true" />
                <div className="oled-focus-reticles" aria-hidden="true" />
                <div className="oled-viewfinder-top">
                  <span className="oled-rec-pill"><span /> REC <i /> PROOF READY</span>
                  <span className="oled-lens-pill">1x</span>
                </div>
                <div className="oled-viewfinder-center">
                  {checkedIn ? (
                    <motion.div
                      className="oled-sealed-stamp"
                      initial={{ opacity: 0, scale: 0.84, rotate: -4 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      transition={SPRING}
                    >
                      <span className="oled-sealed-check"><Check size={25} /></span>
                      <strong>VOW SEALED</strong>
                      <span>{sealClock}</span>
                      <small>LOCAL PREVIEW · NOT SUBMITTED</small>
                    </motion.div>
                  ) : (
                    <>
                      <span className="oled-viewfinder-caption">{cameraActive ? "YOU ARE IN FRAME" : "YOUR WORK. YOUR PROOF."}</span>
                      <span className="oled-viewfinder-orbit"><span /><span /><span /></span>
                      <p className="oled-camera-hint">{cameraActive ? "Camera preview stays on this device." : "A private moment. A simple check-in."}</p>
                    </>
                  )}
                </div>
                <div className="oled-viewfinder-bottom">
                  <span>{checkedIn ? "FRAME SEALED" : "PROOF FRAME"}</span>
                  <span>{checkedIn ? "TAP TO REACT" : clock}</span>
                </div>

                <AnimatePresence>
                  {flash ? (
                    <motion.div
                      className="oled-camera-flash"
                      initial={{ opacity: 0.96 }}
                      animate={{ opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18, ease: "linear" }}
                    />
                  ) : null}
                  {reactions.map((reaction) => (
                    <motion.span
                      key={reaction.id}
                      className="oled-reaction"
                      style={{ left: reaction.x, top: reaction.y }}
                      initial={{ opacity: 0, scale: 0.35, x: 0, y: 0, rotate: -12 }}
                      animate={{ opacity: [0, 1, 1, 0], scale: [0.35, 1.28, 1, 0.84], x: reaction.dx, y: -76, rotate: 12 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.92, ease: "easeOut" }}
                    >
                      {reaction.emoji}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>

              <div className="oled-camera-controls mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  {!cameraActive ? (
                    <motion.button type="button" onClick={() => void enableCamera()} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-small-control">
                      <Camera size={13} /> Enable camera
                    </motion.button>
                  ) : (
                    <motion.button type="button" onClick={disableCamera} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-small-control">
                      <X size={13} /> Turn camera off
                    </motion.button>
                  )}
                  {checkedIn ? (
                    <motion.button type="button" onClick={resetPreview} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-small-control">
                      <RotateCcw size={13} /> Reset preview
                    </motion.button>
                  ) : null}
                </div>
                <motion.button
                  type="button"
                  onClick={sealPreview}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.86 }}
                  transition={SPRING}
                  aria-label="Capture and seal a local preview frame"
                  className="oled-shutter-wrap"
                >
                  <span className="oled-shutter-ring"><span /></span>
                  <span className="oled-shutter-label">{checkedIn ? "CAPTURE AGAIN" : "TAP TO SEAL YOUR VOW"}</span>
                </motion.button>
                <p className="oled-camera-privacy"><LockKeyhole size={11} /> Preview only. Camera frames stay in this tab and are never uploaded.</p>
              </div>

              {cameraError ? <p role="status" className="oled-camera-error">{cameraError}</p> : null}

              <div className="oled-scrub-wrap mt-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="oled-overline">PROOF WINDOW SCRUB</span>
                  <span className="oled-scrub-value">{scrub.toString().padStart(2, "0")}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={scrub}
                  onChange={(event) => setScrub(Number(event.target.value))}
                  aria-label="Scrub the proof preview progress"
                  className="oled-scrub mt-2"
                  style={{ background: "linear-gradient(90deg, #10B981 0%, #34D399 " + scrub + "%, rgba(255,255,255,.12) " + scrub + "%, rgba(255,255,255,.12) 100%)" }}
                />
                <div className="mt-1 flex justify-between">
                  <span className="oled-micro">WINDOW OPEN</span>
                  <span className="oled-micro">{checkedIn ? "SEALED FRAME" : "LIVE PREVIEW"}</span>
                </div>
              </div>
            </motion.section>
          </div>
        </section>

        <section id="method" className="oled-section pb-20 pt-6 sm:pb-24">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="oled-section-kicker">THE VOWLY METHOD</p>
              <h2 className="oled-section-title mt-3">How VOWLY works.</h2>
            </div>
            <p className="oled-section-intro">Less noise around your goals. More proof that you showed up.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <motion.section onPointerMove={(event) => {
              const bounds = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--spot-x", (event.clientX - bounds.left) + "px");
              event.currentTarget.style.setProperty("--spot-y", (event.clientY - bounds.top) + "px");
            }} className="oled-module md:col-span-5" whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }} transition={SPRING}>
              <div className="oled-module-top">
                <span className="oled-overline">01 · PRIVATE BY DESIGN</span>
                <span className="oled-module-icon"><HeartHandshake size={17} /></span>
              </div>
              <h3 className="oled-module-title mt-5">Support without the spotlight.</h3>
              <p className="oled-module-copy mt-2">A weekly buddy can check in one-to-one. Your off-day is not turned into a squad-wide alert or a public explanation.</p>

              <div className="oled-buddy-panel mt-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="oled-overline">WEEKLY BUDDY · PRIVATE</span>
                  <span className="oled-live-mini"><span /> QUIET CHECK-IN</span>
                </div>
                <div className="oled-message-bubble mt-4">
                  <span className="oled-message-icon"><MessageCircle size={14} /></span>
                  <div>
                    <p className="oled-message-text">“You good? No rush, just checking in.”</p>
                    <p className="oled-micro mt-1">A quiet one-to-one prompt.</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <motion.button type="button" onClick={() => setBuddyReply(buddyReply === "back" ? "" : "back")} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className={"oled-reply-pill" + (buddyReply === "back" ? " sent" : "")} aria-pressed={buddyReply === "back"}>{buddyReply === "back" ? <Check size={13} /> : <ArrowRight size={13} />}I’m good — back at it</motion.button>
                  <motion.button type="button" onClick={() => setBuddyReply(buddyReply === "rest" ? "" : "rest")} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className={"oled-reply-pill" + (buddyReply === "rest" ? " sent" : "")} aria-pressed={buddyReply === "rest"}>{buddyReply === "rest" ? <Check size={13} /> : <ArrowRight size={13} />}Taking a planned rest day</motion.button>
                </div>
                <p className="oled-micro mt-2">{buddyReply ? "LOCAL PREVIEW REPLY SELECTED" : "ONE-TO-ONE · NO SQUAD-WIDE ALERT"}</p>
              </div>
              <div className="oled-privacy-line mt-4"><LockKeyhole size={13} /> Public Missed-Day Shame Alerts: <strong>OFF</strong></div>
            </motion.section>

            <motion.section onPointerMove={(event) => {
              const bounds = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--spot-x", (event.clientX - bounds.left) + "px");
              event.currentTarget.style.setProperty("--spot-y", (event.clientY - bounds.top) + "px");
            }} className="oled-module md:col-span-4" whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }} transition={SPRING}>
              <div className="oled-module-top">
                <span className="oled-overline">02 · SHOW THE WORK</span>
                <span className="oled-module-icon"><Clock3 size={17} /></span>
              </div>
              <h3 className="oled-module-title mt-5">Make room for focus.</h3>
              <p className="oled-module-copy mt-2">Open a 25-minute focus block. Start, pause, and return without losing your place.</p>

              <div id="focus-room" className={"oled-focus-room mt-6" + (timerRunning ? " running" : "")}>
                <div className="flex items-center justify-between gap-3">
                  <span className="oled-overline">FOCUS ROOM · {timerPreset}:00</span>
                  <span className="oled-live-mini"><span /> {timerRunning ? "RUNNING" : timerSeconds === 0 ? "COMPLETE" : "READY"}</span>
                </div>
                <div className="oled-timer-presets" role="group" aria-label="Choose a focus block length">{focusPresets.map((preset) => <button key={preset} type="button" onClick={() => { setTimerRunning(false); setTimerPreset(preset); setTimerSeconds(preset * 60); }} aria-pressed={timerPreset === preset}>{preset}:00</button>)}</div>
                <div className="oled-focus-dial mt-5" style={{ background: "conic-gradient(#10B981 " + timerProgress + "%, rgba(255,255,255,.08) " + timerProgress + "% 100%)" }}>
                  <div className="oled-focus-dial-inner">
                    <span className="oled-micro">TIME LEFT</span>
                    <strong>{formatTimer(timerSeconds)}</strong>
                    <span className="oled-micro">{timerRunning ? "IN FOCUS · SQUAD CAN SEE YOU’RE WORKING" : timerSeconds === 0 ? "BLOCK COMPLETE" : "YOUR NEXT BLOCK"}</span>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-center gap-2">
                  <motion.button
                    type="button"
                    onClick={() => setTimerRunning((value) => !value)}
                    disabled={timerSeconds === 0}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING}
                    aria-keyshortcuts="Space"
                    className="oled-button oled-button-verified min-w-[112px]"
                  >
                    {timerRunning ? <Pause size={14} /> : <Play size={14} />}
                    {timerRunning ? "Pause" : "Start"}
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => { setTimerRunning(false); setTimerSeconds(FOCUS_LENGTH); }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING}
                    aria-label="Reset the 25 minute focus timer"
                    className="oled-icon-button"
                  >
                    <RotateCcw size={15} />
                  </motion.button>
                </div>
              </div>
            </motion.section>

            <motion.section onPointerMove={(event) => {
              const bounds = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--spot-x", (event.clientX - bounds.left) + "px");
              event.currentTarget.style.setProperty("--spot-y", (event.clientY - bounds.top) + "px");
            }} className="oled-module md:col-span-3" whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }} transition={SPRING}>
              <div className="oled-module-top">
                <span className="oled-overline">03 · RETURN STRONGER</span>
                <span className="oled-module-icon"><ShieldCheck size={17} /></span>
              </div>
              <h3 className="oled-module-title mt-5">Your streak stays yours.</h3>
              <p className="oled-module-copy mt-2">A teammate’s rest day never erases the progress you earned.</p>

              <div className={"oled-shield-display mt-6" + (shieldEnabled ? " enabled" : "")}>
                <div className="oled-shield-orb"><ShieldCheck size={29} /></div>
                <span className="oled-overline mt-3">PERSONAL RECORD</span>
                <strong>{shieldEnabled ? "14 DAYS" : "14 DAYS"}</strong>
                <span className={"oled-shield-status" + (shieldEnabled ? " active" : "")}>{shieldEnabled ? "PROTECTED" : "EARNED · SHIELD PAUSED"}</span>
              </div>
              <div className="oled-shield-toggle-row mt-3">
                <div>
                  <span className="oled-micro">PERSONAL STREAK SHIELD</span>
                  <p>{shieldEnabled ? "Protection is active" : "Protection is paused"}</p>
                </div>
                <motion.button
                  type="button"
                  role="switch"
                  aria-checked={shieldEnabled}
                  aria-label="Toggle personal streak shield"
                  onClick={() => setShieldEnabled((value) => !value)}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING}
                  className={"oled-switch" + (shieldEnabled ? " on" : "")}
                >
                  <span />
                </motion.button>
              </div>
              <div className="oled-rest-state mt-4">
                <div>
                  <span className="oled-micro">TEAMMATE STATUS</span>
                  <p>{teammateRestDay ? "Iman · Rest Day (Private)" : "Iman · Active today"}</p>
                </div>
                <span className={"oled-rest-dot" + (teammateRestDay ? " rest" : "")} />
              </div>
              <motion.button
                type="button"
                onClick={teammateRestDay ? () => setTeammateRestDay(false) : simulateRestDay}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING}
                className="oled-button oled-button-secondary w-full mt-3"
              >
                {teammateRestDay ? <RotateCcw size={14} /> : <Activity size={14} />}
                {teammateRestDay ? "Reset teammate status" : "Simulate Teammate Rest Day"}
              </motion.button>
              <p className="oled-shield-foot mt-3">{teammateRestDay ? "Iman took a rest day. Your 14-day streak remains 100% intact." : "Try a teammate rest day to see your shield respond."}</p>
            </motion.section>
          </div>
        </section>

        <section id="arc" className="oled-arc-section pb-20 sm:pb-24">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="oled-section-kicker">THE LONG GAME</p>
              <h2 className="oled-section-title mt-3">A promise becomes a pattern.</h2>
            </div>
            <p className="oled-section-intro">A 90-day view of the small actions you actually kept.</p>
          </div>

          <div className="oled-arc-card mt-8">
            <div className="oled-arc-selector">
              <LayoutGroup id="vowly-milestones">
                {milestones.map((item) => (
                  <motion.button
                    key={item.day}
                    type="button"
                    onClick={() => { setMilestoneDay(item.day); setSelectedProofDay(item.day); }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING}
                    aria-pressed={milestoneDay === item.day}
                    className={"oled-milestone" + (milestoneDay === item.day ? " active" : "")}
                  >
                    {milestoneDay === item.day ? <motion.span layoutId="milestone-active" className="oled-milestone-active" transition={SPRING} /> : null}
                    <span className="oled-milestone-number">{item.number}</span>
                    <span className="oled-milestone-name">{item.title}</span>
                  </motion.button>
                ))}
              </LayoutGroup>
            </div>

            <div className="oled-arc-track mt-6" aria-label={"Progress preview: day " + milestoneDay + " of 90"}>
              <motion.div
                className="oled-arc-progress"
                animate={{ width: (milestoneDay / 90) * 100 + "%" }}
                transition={SPRING}
              />
              <motion.span
                className="oled-arc-thumb"
                animate={{ left: (milestoneDay / 90) * 100 + "%" }}
                transition={SPRING}
              />
            </div>

            <section className="oled-proof-grid-wrap mt-7" aria-label="Interactive 90 day proof grid">
              <div className="oled-proof-grid-heading"><div><span className="oled-overline">90-DAY PROOF GRID</span><p>One square. One day. Your record stays yours.</p></div><span className="oled-grid-legend"><i className="sealed" /> SEALED <i className="rest" /> REST · PRIVATE <i className="today" /> CURRENT</span></div>
              <div className="oled-proof-grid mt-4">
                {Array.from({ length: 90 }, (_, index) => {
                  const day = index + 1;
                  const plannedRestDays = [5, 12, 19, 26, 38, 47, 58, 71, 82];
                  const status = day > milestoneDay ? "upcoming" : day === milestoneDay ? "today" : plannedRestDays.includes(day) ? "rest" : "sealed";
                  const detail = status === "sealed" ? "SEALED · 06:15 AM" : status === "rest" ? "REST DAY · PRIVATE" : status === "today" ? "WINDOW OPEN · YOUR TURN" : "NOT STARTED";
                  return <button key={day} type="button" className={"oled-proof-day " + status + (selectedProofDay === day ? " selected" : "")} onClick={() => setSelectedProofDay(day)} title={"Day " + day + " · " + detail} aria-label={"Day " + day + ": " + detail} aria-pressed={selectedProofDay === day}><span className="sr-only">Day {day}</span></button>;
                })}
              </div>
              <p className="oled-proof-grid-detail" aria-live="polite"><strong>DAY {selectedProofDay.toString().padStart(2, "0")}</strong><span>{selectedProofDay > milestoneDay ? "Not started in this preview" : selectedProofDay === milestoneDay ? "Your current proof window is open" : [5, 12, 19, 26, 38, 47, 58, 71, 82].includes(selectedProofDay) ? "Planned rest day · private" : "Sealed · 06:15 AM"}</span></p>
              <p className="oled-micro mt-2">ILLUSTRATIVE PRODUCT PREVIEW · NOT ACCOUNT HISTORY</p>
            </section>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeMilestone.day}
                className="oled-arc-preview mt-8"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <div className="oled-arc-copy">
                  <span className="oled-overline">DAY {activeMilestone.number} · {activeMilestone.label.toUpperCase()}</span>
                  <h3>{activeMilestone.signal}</h3>
                  <p>{activeMilestone.detail}</p>
                </div>
                <div className="oled-arc-telemetry">
                  <div className="oled-arc-telemetry-head">
                    <span className="oled-overline">CONSISTENCY TELEMETRY</span>
                    <span className="oled-live-mini"><span /> LIVE PREVIEW</span>
                  </div>
                  <div className="oled-arc-big">{activeMilestone.number}<span> / 90</span></div>
                  <div className="oled-arc-bar">
                    <motion.span animate={{ width: (milestoneDay / 90) * 100 + "%" }} transition={SPRING} />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="oled-micro">PERSONAL HISTORY</span>
                    <strong>{activeMilestone.metric}</strong>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <section className="oled-final-cta mb-8">
          <div className="oled-final-glow" aria-hidden="true" />
          <div className="relative z-10 max-w-[740px]">
            <p className="oled-section-kicker">ZERO ADS · ZERO PAYWALLS · JUST PROOF</p>
            <h2 className="oled-final-title mt-4">Keep your word.</h2>
            <p className="oled-final-copy mt-4">Start with one habit and the people you trust. Your next return does not need to be loud to matter.</p>
            <motion.a href={destination} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={SPRING} className="oled-button oled-button-primary oled-final-button mt-7">
              Start Your Vow <ArrowRight size={17} />
            </motion.a>
          </div>
          <div className="oled-final-mark"><VowlyMark size={74} /><span>KEEP<br />YOUR WORD.</span></div>
        </section>

        <footer className="oled-footer flex flex-col items-center justify-between gap-4 py-7 sm:flex-row">
          <Link href="/" aria-label="VOWLY home" className="flex items-center gap-2">
            <VowlyMark size={24} />
            <span className="oled-wordmark text-[15px]">VOWLY</span>
          </Link>
          <p>VOWLY · Keep the promise. <span>Privacy-first camera architecture</span> · © 2026 VOWLY</p>
          <div className="flex items-center gap-4">
            <Link href="/auth" className="oled-footer-link">Sign in</Link>
            <Link href="/explore" className="oled-footer-link">Explore</Link>
          </div>
        </footer>
      </div>
      {vowModalOpen ? <div className="oled-modal-backdrop" onClick={() => setVowModalOpen(false)}>
        <section className="oled-vow-modal" role="dialog" aria-modal="true" aria-labelledby="vow-modal-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="oled-modal-close" onClick={() => setVowModalOpen(false)} aria-label="Close vow setup"><X size={18} /></button>
          <span className="oled-modal-icon"><ShieldCheck size={22} /></span>
          <p className="oled-section-kicker mt-5">YOUR FIRST PROMISE</p>
          <h2 id="vow-modal-title">Your vow is ready.</h2>
          <p className="oled-modal-copy">You named the habit. Sign in to save it to your private account, set its proof window, and create an invite link for the people you trust.</p>
          <div className="oled-modal-vow"><span className="oled-overline">YOUR VOW</span><strong>{displayedHabit}</strong></div>
          <Link href={destination} className="oled-button oled-button-primary oled-modal-continue">Continue to {authenticated ? "your dashboard" : "sign in"} <ArrowRight size={16} /></Link>
          <p className="oled-modal-foot">No sample invite link is generated. Your real squad link is created after sign-in.</p>
          <button type="button" className="oled-modal-edit" onClick={() => setVowModalOpen(false)}>Keep editing</button>
        </section>
      </div> : null}
    </main>
  );
}
