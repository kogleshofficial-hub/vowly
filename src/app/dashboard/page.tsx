import Link from "next/link";
import { cookies } from "next/headers";
import { Bell, Flame, LockKeyhole, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { type Profile, type Squad } from "@/lib/types";
import { createSquadAction, joinSquadAction } from "@/app/actions";
import { SignOutButton } from "@/components/sign-out";
import { NudgeAlertBanner } from "@/components/squad-growth";
import { SupportiveNoteButtons } from "@/components/squad/SupportiveNoteButtons";
import { SquadActivityPulse, type SquadActivityEvent } from "@/components/squad/SquadActivityPulse";
import { ProofCard, type ProofComment, type ProofFeedItem } from "@/components/feed/ProofCard";
import { SquadStories, type SquadStory } from "@/components/feed/SquadStories";
import { QuickCheckInSheet } from "@/components/checkin/QuickCheckInSheet";
import { WeeklyBuddyCard } from "@/components/buddy/WeeklyBuddyCard";
import { StartTogetherCard } from "@/components/focus/StartTogetherCard";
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
    db.from("profile_preferences").select("show_deadline_countdown,reminders_enabled,display_name,primary_habit,timezone,reminder_time,profile_visibility").eq("user_id", user.id).maybeSingle(),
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
  const weekStartKey = addDaysToDateKey(today, -6);
  const mondayOffset = (new Date(today + "T12:00:00.000Z").getUTCDay() + 6) % 7;
  const buddyWeekStartKey = addDaysToDateKey(today, -mondayOffset);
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
  const comebackProofIds = new Set((weeklyProofRows ?? []).filter((proof) => proof.is_comeback).map((proof) => proof.id));
  const { data: vouchRows } = rawEntries.length > 0
    ? await db.from("proof_vouches").select("proof_id,witness_id").in("proof_id", rawEntries.map((entry) => entry.id))
    : { data: [] as { proof_id: string; witness_id: string }[] };
  const viewerVouched = new Set((vouchRows ?? []).filter((row) => row.witness_id === user.id).map((row) => row.proof_id));
  const mineToday = rawEntries.some((entry) => entry.user_id === user.id && entry.proof_date === today);

  const { data: encouragementRows } = squad
    ? await db.from("squad_encouragements").select("id,sender_id,recipient_id,message,created_at").eq("squad_id", squad.id).order("created_at", { ascending: false }).limit(20)
    : { data: [] as { id: string; sender_id: string; recipient_id: string; message: string; created_at: string }[] };

  const entries: SignedFeedItem[] = await Promise.all(rawEntries.map(async (entry) => {
    const locked = Boolean(
      squad &&
      !mineToday &&
      entry.user_id !== user.id &&
      entry.squad_id === squad.id
    );
    const supportComments: ProofComment[] = (encouragementRows ?? [])
      .filter((note) => note.recipient_id === entry.user_id)
      .slice(0, 2)
      .map((note) => {
        const sender = peerMap.get(note.sender_id);
        return {
          id: "encouragement-" + note.id,
          username: sender?.username || "teammate",
          display_name: sender?.display_name || sender?.username || "A teammate",
          body: note.message,
          created_at: note.created_at,
        };
      });
    const base = {
      ...entry,
      recent_comments: [...(entry.recent_comments ?? []), ...supportComments].slice(-3),
      comment_count: (entry.comment_count ?? 0) + supportComments.length,
      is_comeback: comebackProofIds.has(entry.id),
      locked,
      allowVouch: Boolean(squad && entry.squad_id === squad.id),
      vouched_by_me: viewerVouched.has(entry.id),
    };
    const path = locked ? entry.preview_image_path : entry.image_path;
    if (!path) return { ...base, imageUrl: null };
    const { data } = await db.storage.from("proof-images").createSignedUrl(path, 600);
    return { ...base, imageUrl: data?.signedUrl ?? null };
  }));

  const todaysProofs = entries.filter((entry) => entry.proof_date === today);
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
    ...(encouragementRows ?? []).map((note) => {
      const sender = peerMap.get(note.sender_id);
      const recipient = peerMap.get(note.recipient_id);
      const senderName = sender?.display_name || sender?.username || "A teammate";
      const recipientName = recipient?.display_name || recipient?.username || "a teammate";
      return {
        id: "encouragement-" + note.id,
        kind: "encouragement" as const,
        title: senderName + " sent a note to " + recipientName,
        detail: note.message,
        createdAt: note.created_at,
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
          <SignOutButton />
        </div>
      </header>

      {errorMessage && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/[0.05] px-4 py-3 text-xs text-red-300">{errorMessage}</p>}
      {latestNudge && squad?.id === latestNudge.squad_id && !mineToday && (
        <NudgeAlertBanner nudgeId={latestNudge.id} teammateName={nudgeSenderName} />
      )}

      <div className="space-y-3">
        <StartTogetherCard squadId={squad?.id ?? null} userId={user.id} habitTitle={myMembership?.habit_title || preferences?.primary_habit || "Daily vow"} alreadyCheckedIn={mineToday} />
      </div>

      <section id="daily-vow" className="surface-card rounded-[24px] p-4 sm:p-5">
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
        {squad ? <QuickCheckInSheet squadId={squad.id} habitTitle={myMembership?.habit_title || preferences?.primary_habit || "Daily vow"} alreadyCheckedIn={mineToday} defaultPublic={Boolean(preferences?.profile_visibility)} today={today} /> : <Link href="#squad-setup" className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#D95D39] px-4 py-3 text-xs font-extrabold text-white">Create or Join a Squad</Link>}
        {squad ? <WeeklyBuddyCard squadId={squad.id} userId={user.id} today={today} weekStartDate={buddyWeekStartKey} /> : <p className="mt-3 text-center text-[10px] text-[#7E8591]">Join a squad to find a weekly buddy.</p>}
        <p className="mt-2 text-center text-[10px] text-[#7E8591]">{profile.current_streak} day personal streak · Personal streaks never erased</p>
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#F3F2EE] px-3 py-2.5 text-[10px] leading-5 text-[#525866]">
          <ShieldCheck size={13} className="shrink-0 text-[#15803D]" />
          Your streak stays yours even if a squadmate misses.
        </p>
      </section>

      {squad ? (
        <>
          <section className="surface-card rounded-[24px] p-4 sm:p-5">
            <SquadActivityPulse squadId={squad.id} initialEvents={activityEvents} />

          {false && pendingMembers.length > 0 && (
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
                    <SupportiveNoteButtons squadId={squad.id} recipientId={member.user_id} context={member.missed_yesterday ? "comeback" : "pending"} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section id="home-feed" className="mt-4">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-black tracking-[.2em] text-lime">LIVE FROM YOUR CIRCLE</p>
                <h2 className="mt-1 text-lg font-black">Squad feed</h2>
              </div>
              <span className="font-mono text-[10px] text-zinc-600">{checkedInCount}/{members.length} checked in</span>
            </div>
            {feedError && <p role="alert" className="mb-3 rounded-xl border border-amber-400/20 px-3 py-2 text-[11px] text-amber-200">The feed could not refresh. Pull to retry.</p>}
            {todaysProofs.length > 0 ? (
              <div className="space-y-5">
                {entries.slice(0, 20).map((entry) => (
                  <div key={entry.id} className="space-y-2">
                    <ProofCard proof={entry} currentUserId={user.id} squadStatus={checkedInCount + "/" + members.length + " Checked In"} />
                    {entry.user_id !== user.id && !entry.locked && squad && <SupportiveNoteButtons squadId={squad.id} recipientId={entry.user_id} proofId={entry.id} context={entry.is_comeback ? "comeback" : "checked-in"} />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#111114] px-5 py-8 text-center">
                <LockKeyhole size={25} className="mx-auto text-zinc-500" />
                <p className="mt-3 text-sm font-bold">Your first check-in starts the feed</p>
                <p className="mt-1 text-xs leading-5 text-zinc-500">Make today&apos;s proof. Your squad activity will appear here.</p>
                <p className="mt-3 text-[10px] text-[#7E8591]">Your verified check-in will appear here.</p>
              </div>
            )}
          </section>
          </section>

        </>
      ) : (
        <section id="squad-setup" className="scroll-mt-24 space-y-4">
          <div className="surface-card overflow-hidden rounded-[24px]">
            <div className="border-b border-[#111315]/[0.07] bg-[radial-gradient(ellipse_at_100%_0%,rgba(217,93,57,.12),transparent_55%),#FFFFFF] px-5 py-5 sm:px-6">
              <p className="text-[9px] font-black tracking-[.18em] text-[#A84123]">YOUR FIRST STEP</p>
              <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#111315]">Start with one promise.</h2>
              <p className="mt-2 max-w-xl text-xs leading-6 text-[#525866]">Create a small squad with people you trust, or join someone who has already invited you. Your personal progress stays yours either way.</p>
            </div>

            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              <details open={!inviteCode} className="group overflow-hidden rounded-2xl border border-[#D95D39]/25 bg-[#FAF9F6]">
                <summary className="flex min-h-[86px] cursor-pointer list-none items-center gap-3 px-4 py-4 marker:hidden [&::-webkit-details-marker]:hidden">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D95D39]/[0.10] text-sm font-black text-[#A84123]">01</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[#111315]">Create a new squad</span>
                    <span className="mt-1 block text-[10px] leading-4 text-[#626A75]">Set the shared goal and invite up to three people</span>
                  </span>
                  <span aria-hidden="true" className="text-xl font-light text-[#A84123] transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="border-t border-[#111315]/[0.07] bg-white p-4">
                  <form action={createSquadAction} className="space-y-3">
                    <label className="block text-[11px] font-semibold text-[#525866]">
                      Squad name
                      <input name="name" required minLength={2} maxLength={48} placeholder="For example, The Study Circle" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 text-sm text-[#111315] placeholder:text-[#626A75] outline-none focus:border-[#D95D39]/60 focus:bg-white" />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-[11px] font-semibold text-[#525866]">
                        Squad cycle
                        <select name="duration" defaultValue="30" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3 text-sm text-[#111315] outline-none focus:border-[#D95D39]/60">
                          <option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option>
                        </select>
                      </label>
                      <label className="block text-[11px] font-semibold text-[#525866]">
                        Squad mission
                        <select name="missionTag" defaultValue="Consistency" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3 text-sm text-[#111315] outline-none focus:border-[#D95D39]/60">
                          <option>Exam Grind</option><option>5AM Club</option><option>75-Day Focus</option><option>Fitness</option><option>Builder Sprint</option><option>Consistency</option>
                        </select>
                      </label>
                    </div>

                    <label className="block text-[11px] font-semibold text-[#525866]">
                      Your daily habit
                      <input name="habit" required minLength={3} maxLength={120} placeholder="What will you do each day?" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 text-sm text-[#111315] placeholder:text-[#626A75] outline-none focus:border-[#D95D39]/60 focus:bg-white" />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-[11px] font-semibold text-[#525866]">
                        Weekly target
                        <select name="charterWeeklyTarget" defaultValue="6" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3 text-sm text-[#111315] outline-none focus:border-[#D95D39]/60">
                          <option value="5">5 of 7 days</option><option value="6">6 of 7 days</option><option value="7">Every day</option>
                        </select>
                      </label>
                      <label className="block text-[11px] font-semibold text-[#525866]">
                        Daily deadline
                        <select name="deadline" defaultValue="23" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3 text-sm text-[#111315] outline-none focus:border-[#D95D39]/60">
                          {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}
                        </select>
                      </label>
                    </div>

                    <details className="rounded-xl border border-[#111315]/[0.08] bg-[#FAF9F6] p-3">
                      <summary className="cursor-pointer text-[11px] font-semibold text-[#525866]">Review the squad promise</summary>
                      <label className="mt-3 block text-[10px] leading-5 text-[#626A75]">
                        Every member agrees to this shared commitment. You can edit it before creating the squad.
                        <textarea name="charterPromise" rows={3} maxLength={280} defaultValue="One person's bad day never erases everyone else's streak. We focus on bounce-back speed." className="mt-2 w-full rounded-lg border border-[#111315]/[0.10] bg-white px-3 py-2.5 text-xs leading-5 text-[#111315] outline-none focus:border-[#D95D39]/60" />
                      </label>
                    </details>

                    <button className="flex min-h-12 w-full items-center justify-center rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-sm font-extrabold text-white transition hover:brightness-[1.03] active:translate-y-[2px] active:border-b">
                      Create your squad
                    </button>
                    <p className="text-center text-[9px] leading-5 text-[#626A75]">You can invite people after your squad is created.</p>
                  </form>
                </div>
              </details>

              <details open={Boolean(inviteCode)} className="group overflow-hidden rounded-2xl border border-[#15803D]/20 bg-[#F6FAF7]">
                <summary className="flex min-h-[86px] cursor-pointer list-none items-center gap-3 px-4 py-4 marker:hidden [&::-webkit-details-marker]:hidden">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15803D]/[0.09] text-sm font-black text-[#166534]">02</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-[#111315]">Join with an invite code</span>
                    <span className="mt-1 block text-[10px] leading-4 text-[#626A75]">Have a six-character code from a friend?</span>
                  </span>
                  <span aria-hidden="true" className="text-xl font-light text-[#166534] transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="border-t border-[#111315]/[0.07] bg-white p-4">
                  <form action={joinSquadAction} className="space-y-3">
                    <label className="block text-[11px] font-semibold text-[#525866]">
                      Invite code
                      <input name="code" required minLength={6} maxLength={6} pattern="[A-Za-z0-9]{6}" autoCapitalize="characters" autoComplete="off" defaultValue={inviteCode} placeholder="ABC123" className="mt-1.5 min-h-12 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 font-mono text-base font-bold uppercase tracking-[.2em] text-[#111315] placeholder:text-[#626A75] outline-none focus:border-[#15803D]/50 focus:bg-white" />
                    </label>
                    <label className="block text-[11px] font-semibold text-[#525866]">
                      Your daily habit in this squad
                      <input name="habit" required minLength={3} maxLength={120} placeholder="What will you work on?" className="mt-1.5 min-h-11 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 text-sm text-[#111315] placeholder:text-[#626A75] outline-none focus:border-[#15803D]/50 focus:bg-white" />
                    </label>
                    <button className="flex min-h-12 w-full items-center justify-center rounded-xl border border-[#15803D]/25 bg-[#15803D]/[0.08] px-4 py-3 text-sm font-extrabold text-[#166534] transition hover:bg-[#15803D]/[0.12]">
                      Join your squad
                    </button>
                  </form>
                  <p className="mt-3 text-center text-[9px] leading-5 text-[#626A75]">Only people with a valid invite code can join a private squad.</p>
                </div>
              </details>
            </div>
          </div>
        </section>
      )}

    </main>
  );
}
