import Link from "next/link";
import { cookies } from "next/headers";
import { Bell, Camera, Flame, LockKeyhole, PlusCircle, ShieldCheck, Trophy, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { type Profile, type Squad } from "@/lib/types";
import { createSquadAction, joinSquadAction } from "@/app/actions";
import { SignOutButton } from "@/components/sign-out";
import { DeadlineTicker } from "@/components/squad-tools";
import { NudgeAlertBanner, SquadDiscoveryControls } from "@/components/squad-growth";
import { StreakShareModal } from "@/components/share/StreakShareModal";
import { MilestoneShareBar } from "@/components/share/MilestoneShareBar";
import { WeeklyWrappedModal } from "@/components/share/WeeklyWrappedModal";
import { InviteConversionCard } from "@/components/squad/InviteConversionCard";
import { SquadPactCard } from "@/components/squad/SquadPactCard";
import { SupportiveNoteButtons } from "@/components/squad/SupportiveNoteButtons";
import { SquadActivityPulse, type SquadActivityEvent } from "@/components/squad/SquadActivityPulse";
import { WeeklySquadRecap } from "@/components/squad/WeeklySquadRecap";
import { InAppReminderBanner } from "@/components/squad/InAppReminderBanner";
import { InstallPromptBanner } from "@/components/pwa/InstallPromptBanner";
import { ProofCard, type ProofFeedItem } from "@/components/feed/ProofCard";
import { SquadStories, type SquadStory } from "@/components/feed/SquadStories";
import { DEMO_SESSION_COOKIE, DEMO_USER_ID } from "@/lib/demoSession";

type PeerProfile = {
  user_id: string;
  username: string;
  display_name?: string;
  avatar_url: string | null;
  rank_tier: string;
};

type SquadMemberRow = {
  id: string;
  squad_id: string;
  user_id: string;
  habit_title: string;
  status: string;
  role: string;
  daily_deadline_hour: number;
  agreed_to_pact: boolean;
  agreed_at: string | null;
  missed_yesterday: boolean;
  comeback_count: number;
  joined_at: string;
  reminder_time: string;
  reminders_enabled: boolean;
};

type SignedFeedItem = ProofFeedItem & {
  imageUrl: string | null;
  locked: boolean;
};


function localDateKey(value: Date, timeZone: string): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  }
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function InstantDemoDashboard() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const stories: SquadStory[] = [
    { userId: "demo-maya", username: "maya", displayName: "Maya Chen", avatarUrl: null, habitTitle: "5:00 AM Cold Shower & Deep Work", verifiedToday: true },
    { userId: "demo-ethan", username: "ethan", displayName: "Ethan Park", avatarUrl: null, habitTitle: "Read 20 pages", verifiedToday: true },
    { userId: DEMO_USER_ID, username: "koglesh", displayName: "Koglesh R. Murugan", avatarUrl: null, habitTitle: "Solve 10 Add Maths Questions", verifiedToday: false },
    { userId: "demo-noah", username: "noah", displayName: "Noah James", avatarUrl: null, habitTitle: "5km Morning Run", verifiedToday: true },
  ];

  const demoProof = (id: string, username: string, displayName: string, habit: string, visual: "morning" | "study" | "run", caption: string, streak: number): ProofFeedItem => ({
    id,
    squad_id: "demo-squad",
    user_id: id,
    username,
    display_name: displayName,
    avatar_url: null,
    rank_tier: streak >= 10 ? "Ironclad" : "Initiate",
    current_streak: streak,
    habit_title: habit,
    xp_earned: 50,
    proof_date: today,
    created_at: now.toISOString(),
    captured_at: null,
    capture_quality_passed: false,
    is_public: false,
    caption,
    respect_count: 0,
    fire_count: 0,
    lightning_count: 0,
    reacted_respect: false,
    reacted_fire: false,
    reacted_lightning: false,
    comment_count: 0,
    recent_comments: [],
    vouch_count: 0,
    peer_witnessed: false,
    sample: true,
    sampleVisual: visual,
  });

  const examples = [
    demoProof("demo-proof-maya", "maya", "Maya Chen", "5:00 AM Cold Shower & Deep Work", "morning", "Day 14 · Started before the noise.", 14),
    demoProof("demo-proof-ethan", "ethan", "Ethan Park", "Read 20 Pages Before Bed", "study", "Twenty pages. No excuses.", 9),
    demoProof("demo-proof-noah", "noah", "Noah James", "5km Morning Run", "run", "One steady kilometre at a time.", 6),
  ];

  return (
    <main className="space-y-5 pb-10">
      <section className="surface-card overflow-hidden rounded-[24px] bg-[radial-gradient(circle_at_90%_0%,rgba(163,230,53,.12),transparent_40%),#111114] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[.2em] text-lime">INSTANT DEMO · LOCAL PREVIEW</p>
            <h1 className="mt-2 text-2xl font-black">Welcome to VOWLY.</h1>
            <p className="mt-2 text-xs leading-5 text-zinc-400">Explore a sample squad and feed. Demo changes stay in this browser and are not synced to an account.</p>
          </div>
          <span className="rounded-full border border-amber/20 bg-amber/[0.07] px-3 py-1.5 text-[9px] font-black tracking-wider text-amber">DEMO DATA</span>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3">
            <Flame size={15} className="text-amber" />
            <p className="mt-2 text-xl font-black">14</p>
            <p className="text-[9px] text-zinc-500">Day streak</p>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3">
            <ShieldCheck size={15} className="text-lime" />
            <p className="mt-2 text-xl font-black">2,450</p>
            <p className="text-[9px] text-zinc-500">XP points</p>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3">
            <Users size={15} className="text-sky-300" />
            <p className="mt-2 text-xl font-black">3/4</p>
            <p className="text-[9px] text-zinc-500">Checked in</p>
          </div>
        </div>
      </section>

      <SquadStories stories={stories} inviteCode="DEMO05" currentUserId={DEMO_USER_ID} />

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[.2em] text-lime">SAMPLE ACTIVITY</p>
            <h2 className="mt-1 text-lg font-black">The 5AM Club</h2>
          </div>
          <span className="text-[9px] font-bold text-zinc-500">READ-ONLY PREVIEW</span>
        </div>
        <div className="space-y-5">
          {examples.map((proof) => <ProofCard key={proof.id} proof={proof} currentUserId={DEMO_USER_ID} />)}
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 text-center">
        <p className="text-sm font-bold">Ready to save your real progress?</p>
        <p className="mt-2 text-xs leading-5 text-zinc-500">Sign in or create an account to sync your profile, squad and check-ins.</p>
        <Link href="/auth" className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-lime px-5 py-3 text-xs font-black text-black">
          <ShieldCheck size={15} /> Sign in to VOWLY
        </Link>
      </section>
    </main>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; error?: string }>;
}) {
  const params = await searchParams;
  const cookieStore = await cookies();
  if (cookieStore.get(DEMO_SESSION_COOKIE)?.value === "1") return <InstantDemoDashboard />;

  const inviteCode = params.invite && /^[a-z0-9]{6}$/i.test(params.invite) ? params.invite.toUpperCase() : "";
  const errorMessage = params.error?.slice(0, 180);

  const db = await createClient().catch((error) => {
    console.warn("VOWLY database client could not be initialized.", error);
    return null;
  });
  if (!db) return <InstantDemoDashboard />;

  let user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null = null;
  try {
    const authResult = await db.auth.getUser();
    user = authResult.data.user;
  } catch (error) {
    console.warn("VOWLY dashboard auth lookup failed.", error);
  }
  if (!user?.id) return <InstantDemoDashboard />;

  const [{ data: profileData }, { data: preferences }, { data: membership }] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    db.from("profile_preferences").select("show_deadline_countdown,reminders_enabled,display_name,primary_habit,timezone,reminder_time").eq("user_id", user.id).maybeSingle(),
    db.from("squad_members").select("squad_id,role,daily_deadline_hour").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle(),
  ]);

  const metadata = user.user_metadata ?? {};
  const metadataUsername = typeof metadata.username === "string" ? metadata.username : "";
  const emailUsername = user.email?.split("@")[0] ?? "";
  const fallbackUsername = (metadataUsername || emailUsername || "member").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) || "member";
  const profile = (profileData as Profile | null) ?? {
    id: user.id,
    username: fallbackUsername,
    avatar_url: typeof metadata.avatar_url === "string" ? metadata.avatar_url : null,
    xp_points: 0,
    current_streak: 0,
    longest_streak: 0,
    rank_tier: "Initiate" as const,
  };

  let squad: Squad | null = null;
  let members: SquadMemberRow[] = [];
  let peerMap = new Map<string, PeerProfile>();
  let latestNudge: { id: string; squad_id: string; sender_id: string } | null = null;
  let nudgeSenderName = "";

  if (membership?.squad_id) {
    const { error: missedRefreshError } = await db.rpc("refresh_squad_missed_yesterday", { p_squad_id: membership.squad_id });
    if (missedRefreshError) console.warn("VOWLY comeback state could not refresh.", missedRefreshError);

    const [{ data: squadData }, { data: memberRows }] = await Promise.all([
      db.from("squads").select("*").eq("id", membership.squad_id).maybeSingle(),
      db.from("squad_members").select("id,squad_id,user_id,habit_title,status,role,daily_deadline_hour,agreed_to_pact,agreed_at,missed_yesterday,comeback_count,joined_at,reminder_time,reminders_enabled").eq("squad_id", membership.squad_id).eq("status", "active"),
    ]);
    squad = squadData as Squad | null;
    members = (memberRows ?? []) as SquadMemberRow[];

    if (members.length > 0) {
      const { data: peers } = await db.from("squad_peer_profiles")
        .select("user_id,username,avatar_url,rank_tier,display_name")
        .in("user_id", members.map((member) => member.user_id));
      peerMap = new Map(((peers ?? []) as PeerProfile[]).map((peer) => [peer.user_id, peer]));
    }

    const { data: nudge } = await db.from("squad_nudges")
      .select("id,squad_id,sender_id")
      .eq("recipient_id", user.id)
      .eq("squad_id", membership.squad_id)
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    latestNudge = nudge;
    if (latestNudge) {
      const { data: sender } = await db.from("squad_peer_profiles")
        .select("username,display_name")
        .eq("user_id", latestNudge.sender_id)
        .maybeSingle();
      nudgeSenderName = sender?.display_name || sender?.username || "A teammate";
    }
  }

  const timezone = preferences?.timezone || "UTC";
  const today = localDateKey(new Date(), timezone);
  const yesterdayKey = addDaysToDateKey(today, -1);
  const weekStartKey = addDaysToDateKey(today, -6);
  const { data: rawFeed, error: feedError } = await db.rpc("get_vowly_proof_feed", {
    p_squad_id: squad?.id ?? null,
    p_public_only: false,
    p_limit: 100,
  });

  const rawEntries = ((rawFeed ?? []) as ProofFeedItem[]).filter((entry) => !squad || entry.squad_id === squad.id);
  const { data: weeklyProofRows } = squad
    ? await db.from("daily_proofs")
        .select("id,user_id,proof_date,created_at,habit_title,is_comeback")
        .eq("squad_id", squad.id)
        .gte("proof_date", weekStartKey)
        .lte("proof_date", today)
    : { data: [] as { id: string; user_id: string; proof_date: string; created_at: string; habit_title: string; is_comeback: boolean }[] };
  const weeklyProofs = rawEntries.filter((entry) => entry.proof_date >= weekStartKey && entry.proof_date <= today);
  const comebackProofIds = new Set((weeklyProofRows ?? []).filter((proof) => proof.is_comeback).map((proof) => proof.id));
  const { data: vouchRows } = rawEntries.length > 0
    ? await db.from("proof_vouches").select("proof_id,witness_id").in("proof_id", rawEntries.map((entry) => entry.id))
    : { data: [] as { proof_id: string; witness_id: string }[] };
  const viewerVouched = new Set((vouchRows ?? []).filter((row) => row.witness_id === user.id).map((row) => row.proof_id));
  const mineToday = rawEntries.some((entry) => entry.user_id === user.id && entry.proof_date === today);

  const entries: SignedFeedItem[] = await Promise.all(rawEntries.map(async (entry) => {
    const locked = Boolean(
      squad &&
      !mineToday &&
      entry.user_id !== user.id &&
      entry.squad_id === squad.id
    );
    const path = locked ? entry.preview_image_path : entry.image_path;
    if (!path) return { ...entry, is_comeback: comebackProofIds.has(entry.id), imageUrl: null, locked, allowVouch: Boolean(squad && entry.squad_id === squad.id), vouched_by_me: viewerVouched.has(entry.id) };
    const { data } = await db.storage.from("proof-images").createSignedUrl(path, 600);
    return { ...entry, is_comeback: comebackProofIds.has(entry.id), imageUrl: data?.signedUrl ?? null, locked, allowVouch: Boolean(squad && entry.squad_id === squad.id), vouched_by_me: viewerVouched.has(entry.id) };
  }));

  const todaysProofs = entries.filter((entry) => entry.proof_date === today);
  const ownProof = entries.find((entry) => entry.user_id === user.id && entry.proof_date === today);
  const storyMembers: SquadStory[] = members.map((member) => {
    const peer = peerMap.get(member.user_id);
    const proof = todaysProofs.find((entry) => entry.user_id === member.user_id);
    const isCurrent = member.user_id === user.id;
    return {
      userId: member.user_id,
      username: peer?.username ?? (isCurrent ? profile.username : "member"),
      displayName: peer?.display_name || peer?.username || (isCurrent ? (preferences?.display_name || profile.username) : "Squad member"),
      avatarUrl: peer?.avatar_url ?? (isCurrent ? profile.avatar_url : null),
      habitTitle: member.habit_title,
      verifiedToday: Boolean(proof),
      proofId: proof?.id,
      imageUrl: proof?.imageUrl ?? null,
      capturedAt: proof?.captured_at ?? null,
      locked: proof?.locked ?? false,
      respectCount: proof?.respect_count ?? 0,
      fireCount: proof?.fire_count ?? 0,
      lightningCount: proof?.lightning_count ?? 0,
      reactedRespect: proof?.reacted_respect ?? false,
      reactedFire: proof?.reacted_fire ?? false,
      reactedLightning: proof?.reacted_lightning ?? false,
    };
  });

  const checkedInCount = todaysProofs.filter((entry) => members.some((member) => member.user_id === entry.user_id)).length;
  const myMembership = members.find((member) => member.user_id === user.id);
  const pendingMembers = members.filter((member) => member.user_id !== user.id && !todaysProofs.some((proof) => proof.user_id === member.user_id));
  const recapDays = Array.from({ length: 7 }, (_, index) => {
    const date = addDaysToDateKey(weekStartKey, index);
    const day = new Date(date + "T12:00:00.000Z");
    return {
      date,
      label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(day),
    };
  });
  const expectedVows = members.reduce((sum, member) => {
    const joinedKey = localDateKey(new Date(member.joined_at), timezone);
    const elapsed = Math.floor((Date.parse(today + "T00:00:00Z") - Date.parse(joinedKey + "T00:00:00Z")) / 86400000) + 1;
    return sum + Math.max(1, Math.min(7, elapsed));
  }, 0);
  const weeklyComebacks = (weeklyProofRows ?? []).filter((proof) => proof.is_comeback).length;
  const activityEvents: SquadActivityEvent[] = [
    ...(weeklyProofRows ?? []).map((proof) => {
      const peer = peerMap.get(proof.user_id);
      const name = peer?.display_name || peer?.username || "A teammate";
      return {
        id: "proof-" + proof.id,
        kind: proof.is_comeback ? "comeback" as const : "checkin" as const,
        title: proof.is_comeback ? name + " logged a Comeback Check-In" : name + " checked in",
        detail: proof.habit_title || "Daily vow",
        createdAt: proof.created_at,
      };
    }),
    ...members.filter((member) => member.agreed_at).map((member) => {
      const peer = peerMap.get(member.user_id);
      return {
        id: "pact-" + member.user_id,
        kind: "pact" as const,
        title: (peer?.display_name || peer?.username || "A teammate") + " signed the Squad Pact",
        detail: "Squad Commitment Agreement",
        createdAt: member.agreed_at as string,
      };
    }),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);
  const weekTracker = Array.from({ length: 7 }, (_, index) => {
    const key = addDaysToDateKey(weekStartKey, index);
    const day = new Date(key + "T12:00:00.000Z");
    const label = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(day).slice(0, 1);
    return {
      date: key,
      label,
      checkedIn: rawEntries.some((entry) => entry.user_id === user.id && entry.proof_date === key),
    };
  });

  return (
    <main className="relative space-y-5 pb-28">
      <header className="flex items-center justify-between pb-1">
        <div>
          <p className="text-[10px] font-black tracking-[.2em] text-lime">VOWLY · HOME FEED</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight">{squad?.name ?? "Your daily promise"}</h1>
          <p className="mt-1 text-[11px] text-zinc-500">{squad ? squad.duration_days + "-day squad · " + members.length + "/4 members · " + (squad.mission_tag || "Consistency") : "Build a steady routine with people beside you."}</p>
        </div>
        <div className="flex items-center gap-2">
          <span title="Earned every 7 consecutive check-ins. Automatically protects your streak if you miss 1 day." className="rounded-full border border-[#D95D39]/25 bg-[#D95D39]/10 px-2.5 py-1.5 font-mono text-[10px] font-bold tabular-nums text-[#F08A6B]">🛡️ {profile.grace_shields ?? 1}/3</span>
          <span className="rounded-full border border-lime/15 bg-lime/[0.06] px-2.5 py-1.5 font-mono text-[10px] font-bold text-lime">{profile.xp_points} XP</span>
          <SignOutButton />
        </div>
      </header>

      <InstallPromptBanner />

      {errorMessage && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/[0.05] px-4 py-3 text-xs text-red-300">{errorMessage}</p>}
      {latestNudge && squad?.id === latestNudge.squad_id && !mineToday && (
        <NudgeAlertBanner nudgeId={latestNudge.id} teammateName={nudgeSenderName} />
      )}

      <section className="surface-card rounded-[24px] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[.16em] text-[#D95D39]">YOUR DAILY VOW</p>
            <h2 className="mt-1 text-lg font-bold">{myMembership?.habit_title || preferences?.primary_habit || "Set your daily habit"}</h2>
            <p className="mt-1 text-[11px] text-zinc-500">Small promises, kept one day at a time.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings#daily-reminders" aria-label="Manage daily check-in reminders" className="flex h-8 w-8 items-center justify-center rounded-full border border-[#111315]/[0.10] bg-white text-[#D95D39]">
              <Bell size={15} strokeWidth={1.75} />
            </Link>
            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-1.5 text-[9px] font-bold text-[#15803D]">
              {mineToday ? "CHECKED IN" : "READY WHEN YOU ARE"}
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-7 gap-2">
          {weekTracker.map((day) => (
            <div key={day.date} className="text-center">
              <span className="text-[9px] font-semibold text-zinc-500">{day.label}</span>
              <span className={"mx-auto mt-1.5 flex h-8 w-8 items-center justify-center rounded-full border text-[10px] font-mono font-bold " + (day.checkedIn ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]" : "border-[#111315]/[0.08] bg-[#F3F2EE] text-[#868C98]")}>
                {day.checkedIn ? "✓" : "·"}
              </span>
            </div>
          ))}
        </div>
        <Link href={squad ? (mineToday ? "#home-feed" : "/verify") : "/squads"} className="btn-primary mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold">
          <Camera size={16} /> {squad ? (mineToday ? "View Today's Check-In" : "Tap to Check In & Upload Proof") : "Create or Join a Squad"}
        </Link>
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#F3F2EE] px-3 py-2.5 text-[10px] leading-5 text-[#525866]">
          <ShieldCheck size={13} className="shrink-0 text-[#15803D]" />
          Your streak stays yours even if a squadmate misses.
        </p>
      </section>

      <section className="rounded-[24px] border border-white/[0.08] bg-[radial-gradient(circle_at_90%_0%,rgba(163,230,53,.10),transparent_35%),#111114] p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/[0.07] bg-black/20 px-3 py-3">
            <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-[.16em] text-zinc-500"><Flame size={12} className="text-amber" /> YOUR STREAK <span className="ml-auto rounded-full border border-[#D95D39]/25 bg-[#D95D39]/10 px-2 py-0.5 text-[9px] font-bold tabular-nums text-[#F08A6B]">🛡️ {profile.grace_shields ?? 1}/3</span></div>
            <p className="mt-1 text-2xl font-black tabular-nums">{profile.current_streak}<span className="ml-1 text-[10px] font-semibold text-zinc-500">{profile.current_streak === 1 ? "day" : "days"}</span></p>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-black/20 px-3 py-3">
            <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-[.16em] text-zinc-500"><Users size={12} className="text-lime" /> SQUAD STREAK</div>
            <p className="mt-1 text-2xl font-black tabular-nums">{squad?.squad_streak ?? 0}<span className="ml-1 text-[10px] font-semibold text-zinc-500">days</span></p>
          </div>
        </div>
        <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-zinc-400">Grace Shield</span>
            <span title="Earned every 7 consecutive check-ins. Automatically protects your streak if you miss 1 day." className="rounded-full border border-[#D95D39]/25 bg-[#D95D39]/10 px-2.5 py-1 text-[10px] font-bold tabular-nums text-[#F08A6B]">🛡️ {profile.grace_shields ?? 1}/3 Shields</span>
          </div>
          <p className="mt-1 text-[10px] leading-5 text-zinc-500">Earned every 7 consecutive check-ins. Automatically protects your streak if you miss 1 day.</p>
          <div className="mt-2 grid grid-cols-7 gap-1" aria-label={(profile.consecutive_days_toward_shield ?? 0) + " of 7 days to next Grace Shield"}>
            {Array.from({ length: 7 }, (_, index) => <span key={index} className={"h-1.5 rounded-full " + (index < (profile.consecutive_days_toward_shield ?? 0) ? "bg-[#D95D39]" : "bg-white/10")} />)}
          </div>
          <p className="mt-1 text-right font-mono text-[9px] tabular-nums text-zinc-500">{profile.consecutive_days_toward_shield ?? 0} / 7 days to next Grace Shield</p>
        </div>
        {profile.last_shield_used_date === yesterdayKey && (
          <p role="status" className="mt-3 rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.07] px-3 py-2.5 text-[10px] leading-5 text-[#F08A6B]">Grace Shield activated · Your streak was protected for yesterday. Keep showing up today.</p>
        )}
        {squad && <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
          <span className="text-[10px] text-zinc-500">{checkedInCount}/{members.length} members checked in today</span>
          <span className="rounded-full border border-amber/15 bg-amber/[0.06] px-2.5 py-1 text-[9px] font-bold text-amber">{Number(squad.multiplier).toFixed(1)}x squad multiplier</span>
        </div>}
        <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3">
          <span className="text-[10px] text-zinc-500">Compete at your own pace</span>
          <Link href="/leaderboard" className="inline-flex items-center gap-1.5 text-[10px] font-bold text-lime"><Trophy size={13} /> Leaderboard</Link>
        </div>
      </section>

      <MilestoneShareBar
        currentStreak={profile.current_streak}
        squadCode={squad?.invite_code}
        squadName={squad?.name ?? "My VOWLY squad"}
      />

      {squad ? (
        <>
          <InAppReminderBanner
            enabled={preferences?.reminders_enabled === true}
            reminderTime={preferences?.reminder_time || "20:00"}
            completed={mineToday}
          />
          <div className="rounded-xl border border-[#D95D39]/15 bg-[#FAF9F6] px-3 py-2.5 text-[10px] font-semibold text-[#A84123]">
            Resilience Rule · Teammate off-days never reset your personal streak.
          </div>
          {myMembership?.missed_yesterday && (
            <section className="rounded-[22px] border border-[#D95D39]/20 bg-[#FAF9F6] p-5 text-[#111315]">
              <p className="text-[10px] font-bold tracking-[.16em] text-[#A84123]">COMEBACK CHECK-IN</p>
              <h2 className="mt-2 text-lg font-extrabold">Welcome back · One off day does not erase your progress.</h2>
              <p className="mt-2 text-xs leading-6 text-[#525866]">Show up today to log a Comeback Check-In and keep your momentum moving forward.</p>
              <Link href={mineToday ? "#home-feed" : "/verify"} className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-xs font-extrabold text-white transition active:translate-y-[2px] active:border-b">
                {mineToday ? "Today's comeback is recorded" : "Log Today's Comeback Check-In"}
              </Link>
            </section>
          )}
          {!myMembership?.agreed_to_pact && (
            <SquadPactCard
              squadId={squad.id}
              squadName={squad.name}
              durationDays={squad.charter_duration_days || squad.duration_days}
              weeklyTarget={squad.charter_weekly_target || 6}
              promise={squad.charter_promise || "One person's bad day never erases everyone else's streak. We focus on bounce-back speed."}
              members={members.map((member) => ({
                userId: member.user_id,
                name: peerMap.get(member.user_id)?.display_name || peerMap.get(member.user_id)?.username || "Squad member",
                habit: member.habit_title,
                agreed: member.agreed_to_pact,
              }))}
              currentUserSigned={Boolean(myMembership?.agreed_to_pact)}
            />
          )}
          {preferences?.show_deadline_countdown !== false && <div className="xl:hidden"><DeadlineTicker deadlineHour={myMembership?.daily_deadline_hour ?? membership?.daily_deadline_hour ?? 23} completed={mineToday} notificationsEnabled={preferences?.reminders_enabled === true} /></div>}
          <SquadActivityPulse squadId={squad.id} initialEvents={activityEvents} />
          <WeeklySquadRecap
            squadName={squad.name}
            days={recapDays}
            members={members.map((member) => ({
              userId: member.user_id,
              name: peerMap.get(member.user_id)?.display_name || peerMap.get(member.user_id)?.username || "Squad member",
            }))}
            proofs={(weeklyProofRows ?? []).map((proof) => ({
              userId: proof.user_id,
              proofDate: proof.proof_date,
              isComeback: proof.is_comeback,
            }))}
            expectedVows={expectedVows}
            comebackCount={weeklyComebacks}
          />
          <SquadStories stories={storyMembers} inviteCode={squad.invite_code} currentUserId={user.id} />

          {pendingMembers.length > 0 && (
            <section className="surface-card rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-black tracking-[.16em] text-zinc-500">SUPPORT YOUR SQUADMATES</p>
                <span className="text-[9px] text-amber">{pendingMembers.length} awaiting today&apos;s vow</span>
              </div>
              <div className="mt-3 space-y-3">
                {pendingMembers.map((member) => (
                  <div key={member.id} className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
                    <p className="text-[10px] font-semibold text-zinc-300">{peerMap.get(member.user_id)?.display_name || peerMap.get(member.user_id)?.username || "Squad member"}</p>
                    <p className="mt-1 text-[9px] text-zinc-500">{member.missed_yesterday ? "A gentle return is always welcome." : member.habit_title}</p>
                    <SupportiveNoteButtons squadId={squad.id} recipientId={member.user_id} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {ownProof && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lime/15 bg-lime/[0.04] p-3">
              <div>
                <p className="text-xs font-bold text-lime">Today&apos;s vow is recorded</p>
                <p className="mt-1 text-[10px] text-zinc-500">Your streak is moving. Share the moment.</p>
              </div>
              <StreakShareModal
                proofId={ownProof.id}
                streak={profile.current_streak}
                habitTitle={ownProof.habit_title || "My daily habit"}
                squadName={squad.name}
                multiplier={Number(squad.multiplier)}
              />
            </section>
          )}

          <section id="home-feed">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-black tracking-[.2em] text-lime">LIVE FROM YOUR CIRCLE</p>
                <h2 className="mt-1 text-lg font-black">Squad feed</h2>
              </div>
              <span className="text-[10px] text-zinc-600">{entries.length} check-ins</span>
            </div>
            {feedError && <p role="alert" className="mb-3 rounded-xl border border-amber-400/20 px-3 py-2 text-[11px] text-amber-200">The feed could not refresh. Pull to retry.</p>}
            {entries.length > 0 ? (
              <div className="space-y-5">
                {entries.map((entry) => <ProofCard key={entry.id} proof={entry} currentUserId={user.id} squadStatus={checkedInCount + "/" + members.length + " Checked In"} />)}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#111114] px-5 py-8 text-center">
                <LockKeyhole size={25} className="mx-auto text-zinc-500" />
                <p className="mt-3 text-sm font-bold">Your first check-in starts the feed</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">Make today&apos;s proof. Your squad activity will appear here.</p>
                <Link href="/verify" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lime px-4 py-2.5 text-xs font-extrabold text-black"><Camera size={14} /> Snap daily proof</Link>
              </div>
            )}
          </section>

          <section className="surface-card rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold tracking-[.18em] text-zinc-500">SQUAD COMMAND</p>
                <p className="mt-1 text-sm font-bold">Bring one more person in</p>
              </div>
              <PlusCircle size={19} className="text-lime" />
            </div>
            <p className="mt-2 text-xs leading-5 text-zinc-500">Invite people you trust. Squads stay small so everyone can be seen.</p>
            <InviteConversionCard
              code={squad.invite_code}
              squadName={squad.name}
              inviteOpens={squad.invite_link_opens || 0}
              inviteConversions={squad.invite_conversions || 0}
              showMetrics={myMembership?.role === "owner"}
            />
            <WeeklyWrappedModal
              squadName={squad.name}
              missionTag={squad.mission_tag || "Consistency"}
              members={members.map((member) => ({
                userId: member.user_id,
                name: peerMap.get(member.user_id)?.display_name || peerMap.get(member.user_id)?.username || "Squad member",
              }))}
              proofs={weeklyProofs.map((proof) => ({
                userId: proof.user_id,
                proofDate: proof.proof_date,
                respectCount: proof.respect_count,
                fireCount: proof.fire_count,
                lightningCount: proof.lightning_count,
              }))}
            />
            {myMembership?.role === "owner" && (
              <SquadDiscoveryControls
                squadId={squad.id}
                initiallyPublic={Boolean(squad.is_public)}
                initialCategory={squad.category || "Builders"}
              />
            )}
          </section>
        </>
      ) : (
        <section className="space-y-4">
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2 text-lime"><Users size={18} /><h2 className="text-sm font-bold text-white">Create your squad</h2></div>
            <p className="mt-2 text-xs leading-5 text-zinc-500">Choose a habit, set a deadline, and invite people to keep you accountable.</p>
            <form action={createSquadAction} className="mt-4 space-y-3">
              <input name="name" required minLength={2} maxLength={48} placeholder="Squad name" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm outline-none focus:border-lime/40" />
              <select name="duration" defaultValue="30" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm"><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option></select>
              <label className="block text-[10px] text-zinc-500">Squad mission
                <select name="missionTag" defaultValue="Consistency" className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white">
                  <option>Exam Grind</option><option>5AM Club</option><option>75-Day Focus</option><option>Fitness</option><option>Builder Sprint</option><option>Consistency</option>
                </select>
              </label>
              <input name="habit" required minLength={3} maxLength={120} placeholder="Your daily habit" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm outline-none focus:border-lime/40" />
              <label className="block text-[10px] text-zinc-500">Weekly consistency target
                <select name="charterWeeklyTarget" defaultValue="6" className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white">
                  <option value="5">5 of 7 days</option><option value="6">6 of 7 days</option><option value="7">Every day</option>
                </select>
              </label>
              <label className="block text-[10px] text-zinc-500">Shared resilience promise
                <textarea name="charterPromise" rows={3} maxLength={280} defaultValue="One person's bad day never erases everyone else's streak. We focus on bounce-back speed." className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-xs leading-5 text-white" />
              </label>
              <label className="block text-[10px] text-zinc-500">Daily check-in deadline <select name="deadline" defaultValue="23" className="ml-2 rounded-lg border border-white/10 bg-black/30 p-2 text-sm text-white">{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}</select></label>
              <button className="w-full rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] py-3.5 text-sm font-extrabold text-white">Create squad</button>
            </form>
          </div>
          <div className="surface-card rounded-2xl p-5">
            <h2 className="text-sm font-bold">Join with an invite code</h2>
            <form action={joinSquadAction} className="mt-4 space-y-3">
              <input name="code" required minLength={6} maxLength={6} defaultValue={inviteCode} placeholder="6-CHARACTER CODE" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 font-mono uppercase tracking-[.2em]" />
              <input name="habit" required minLength={3} maxLength={120} placeholder="Your daily habit" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm" />
              <button className="w-full rounded-xl border border-white/15 py-3.5 text-sm font-bold text-white">Join squad</button>
            </form>
          </div>
        </section>
      )}

      <Link href={mineToday ? "#home-feed" : "/verify"} className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-[360px] -translate-x-1/2 items-center justify-center gap-2 rounded-2xl bg-lime px-5 py-3.5 text-sm font-black text-black shadow-[0_12px_36px_rgba(163,230,53,.22)] transition active:scale-[.98] md:bottom-6 md:left-auto md:right-[360px] md:w-auto md:translate-x-0">
        <Camera size={17} /> {mineToday ? "View today's proof" : "+ Snap Daily Proof"}
      </Link>
    </main>
  );
}
