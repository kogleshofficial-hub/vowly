import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { type Profile, type Squad, type SquadMember, type DailyProof } from "@/lib/types";
import { createSquadAction, joinSquadAction } from "@/app/actions";
import { Camera, Flame, LockKeyhole, ShieldCheck, Trophy, Users } from "lucide-react";
import { SignOutButton } from "@/components/sign-out";
import { DeadlineTicker, InviteButtons } from "@/components/squad-tools";
import { ProofShareControls } from "@/components/proof-share-controls";
import { VouchButton } from "@/components/vouch-button";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { ProofImage } from "@/components/ui/ProofImage";
import { NudgeAlertBanner, NudgeButton, SquadDiscoveryControls } from "@/components/squad-growth";
import { StreakShareModal } from "@/components/share/StreakShareModal";

type PeerProfile = { user_id: string; username: string; display_name?: string; bio?: string; avatar_url: string | null; rank_tier: string };
type ProofWithImage = DailyProof & {
  signedUrl?: string;
  share_token?: string | null;
  share_enabled?: boolean;
  proof_hash?: string | null;
  captured_at?: string | null;
  vouch_count?: number;
  vouched_by_me?: boolean;
};

export default async function DashboardPage({ searchParams }: {
  searchParams: Promise<{ invite?: string; error?: string }>;
}) {
  const params = await searchParams;
  const inviteCode = params.invite && /^[a-z0-9]{6}$/i.test(params.invite) ? params.invite.toUpperCase() : "";
  const errorMessage = params.error?.slice(0, 180);

  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const [{ data: profileData }, { data: preferences }] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).single(),
    db.from("profile_preferences").select("show_deadline_countdown,reminders_enabled").eq("user_id", user.id).maybeSingle(),
  ]);
  const profile = profileData as Profile | null;
  if (!profile) return <main className="mx-auto min-h-screen max-w-md p-6 text-zinc-400">Your profile is being prepared. Refresh shortly.</main>;

  const { data: membership } = await db.from("squad_members")
    .select("squad_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  let latestNudge: { id: string; squad_id: string; sender_id: string } | null = null;
  let nudgeSenderName = "";
  if (membership) {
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
      const { data: nudgePeer } = await db.from("squad_peer_profiles")
        .select("username,display_name")
        .eq("user_id", latestNudge.sender_id)
        .maybeSingle();
      nudgeSenderName = nudgePeer?.display_name || nudgePeer?.username || "A teammate";
    }
  }

  let squad: Squad | null = null;
  let members: SquadMember[] = [];
  let proofs: ProofWithImage[] = [];
  let mine: ProofWithImage | undefined;

  if (membership) {
    const { data: squadData } = await db.from("squads").select("*").eq("id", membership.squad_id).maybeSingle();
    squad = squadData as Squad | null;
    if (squad) {
      const [{ data: memberData }, { data: peerData }] = await Promise.all([
        db.from("squad_members").select("*").eq("squad_id", squad.id).eq("status", "active"),
        db.from("squad_peer_profiles").select("user_id,username,avatar_url,rank_tier,display_name,bio")
      ]);
      const peerMap = new Map(((peerData ?? []) as PeerProfile[]).map((peer) => [peer.user_id, peer]));
      members = ((memberData ?? []) as SquadMember[]).map((member) => {
        const peer = peerMap.get(member.user_id);
        return {
          ...member,
          profile: peer ? {
            id: member.user_id,
            username: peer.username,
            avatar_url: peer.avatar_url,
            rank_tier: peer.rank_tier as Profile["rank_tier"],
            display_name: peer.display_name,
            bio: peer.bio
          } : undefined
        };
      });

      const today = new Date().toISOString().slice(0, 10);
      const { data: proofData } = await db.from("daily_proofs").select("*").eq("squad_id", squad.id).eq("proof_date", today);
      proofs = (proofData ?? []) as ProofWithImage[];
      mine = proofs.find((proof) => proof.user_id === user.id);

      if (proofs.length > 0) {
        const { data: vouchData } = await db.from("proof_vouches")
          .select("proof_id,witness_id")
          .in("proof_id", proofs.map((proof) => proof.id));
        const vouchesByProof = new Map<string, { count: number; vouchedByMe: boolean }>();
        for (const vouch of vouchData ?? []) {
          const current = vouchesByProof.get(vouch.proof_id) ?? { count: 0, vouchedByMe: false };
          current.count += 1;
          if (vouch.witness_id === user.id) current.vouchedByMe = true;
          vouchesByProof.set(vouch.proof_id, current);
        }
        proofs = proofs.map((proof) => ({
          ...proof,
          vouch_count: vouchesByProof.get(proof.id)?.count ?? 0,
          vouched_by_me: vouchesByProof.get(proof.id)?.vouchedByMe ?? false
        }));
        mine = proofs.find((proof) => proof.user_id === user.id);
      }

      // The private Storage policy unlocks other members' proof photos only after this user's same-day check-in.
      if (mine) {
        proofs = await Promise.all(proofs.map(async (proof) => {
          const { data } = await db.storage.from("proof-images").createSignedUrl(proof.image_url, 120);
          return { ...proof, signedUrl: data?.signedUrl };
        }));
        mine = proofs.find((proof) => proof.user_id === user.id);
      }
    }
  }

  const myMembership = members.find((member) => member.user_id === user.id);
  const checkedInCount = proofs.length;

  return <main className="mx-auto min-h-screen max-w-none border-0 px-5 pb-28">
    <header className="flex items-center justify-between py-6">
      <Link href="/" className="text-lg font-black tracking-[.2em]">VOWLY<span className="text-lime">.</span></Link>
      <div className="flex items-center gap-2">
        <span className="rounded-full border border-zinc-800 px-3 py-1.5 font-mono text-xs text-lime">{profile.xp_points} XP</span>
        <span className="rounded-full bg-lime/10 px-2.5 py-1.5 text-xs text-lime">{profile.rank_tier}</span>          <span className="rounded-full border border-zinc-800 px-1.5 py-1.5 text-[9px] font-bold tracking-wide text-zinc-400 sm:px-2.5 sm:text-[10px]">DAY 1 VOW</span>
        <SignOutButton />
      </div>
    </header>

    {errorMessage && <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-300">{errorMessage}</p>}
    {latestNudge && squad?.id === latestNudge.squad_id && !mine && (
      <NudgeAlertBanner nudgeId={latestNudge.id} teammateName={nudgeSenderName} />
    )}

    <div className="panel flex items-center justify-between rounded-2xl p-4">
      <div><p className="text-xs text-zinc-500">YOUR STREAK</p><p className="mt-1 text-2xl font-black">{profile.current_streak}<span className="ml-2 text-sm font-medium text-zinc-500">days</span></p></div>
      <Flame className="text-amber" size={28} />
    </div>

    <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 bg-panel px-4 py-3">
      <span className="text-xs text-zinc-400">Compete at your own pace</span>
      <Link href="/leaderboard" className="inline-flex items-center gap-2 text-xs font-bold text-lime"><Trophy size={15} /> Global leaderboard</Link>
    </div>

    {!squad ? (
      <section className="mt-9">
        <p className="text-xs font-bold tracking-[.18em] text-lime">YOUR NEXT CHAPTER</p>
        <h1 className="mt-2 text-3xl font-black">Make it real.</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">Create a squad or join people building alongside you.</p>
        <div className="panel mt-6 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-lime"><Users size={18} /><h2 className="font-bold text-white">Create a squad</h2></div>
          <form action={createSquadAction} className="mt-4 space-y-3">
            <input name="name" required minLength={2} maxLength={48} placeholder="Squad name" className="w-full rounded-xl border border-zinc-800 bg-ink px-3 py-3 text-sm" />
            <select name="duration" defaultValue="30" className="w-full rounded-xl border border-zinc-800 bg-ink px-3 py-3 text-sm"><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option></select>
            <input name="habit" required minLength={3} maxLength={120} placeholder="My daily habit" className="w-full rounded-xl border border-zinc-800 bg-ink px-3 py-3 text-sm" />
            <label className="block text-xs text-zinc-500">Daily check-in deadline <select name="deadline" defaultValue="23" className="ml-2 rounded-lg border border-zinc-800 bg-ink p-2 text-sm text-white">{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}</select></label>
            <button className="w-full rounded-xl bg-lime py-3.5 font-bold text-ink active:scale-[.99]">Create squad</button>
          </form>
        </div>
        <div className="panel mt-4 rounded-2xl p-5">
          <h2 className="font-bold">Join with an invite code</h2>
          <form action={joinSquadAction} className="mt-4 space-y-3">
            <input name="code" required minLength={6} maxLength={6} defaultValue={inviteCode} placeholder="6-CHARACTER CODE" className="w-full rounded-xl border border-zinc-800 bg-ink px-3 py-3 font-mono uppercase tracking-[.2em]" />
            <input name="habit" required minLength={3} maxLength={120} placeholder="Your daily habit" className="w-full rounded-xl border border-zinc-800 bg-ink px-3 py-3 text-sm" />
            <button className="w-full rounded-xl border border-zinc-700 py-3.5 font-bold">Join squad</button>
          </form>
        </div>
      </section>
    ) : (
      <>
        <section className="mt-8">
          <p className="text-xs font-bold tracking-[.18em] text-lime">SQUAD COMMAND</p>
          <h1 className="mt-2 text-3xl font-black">{squad.name}</h1>
          <p className="mt-1 text-sm text-zinc-500">{squad.duration_days}-day vow · {members.length}/4 members</p>
        </section>

        <div className="panel mt-6 rounded-2xl border-amber/20 p-4">
          <div className="flex justify-between"><span className="text-xs font-bold tracking-wider text-amber">SQUAD STREAK</span><span className="font-mono text-xl font-bold text-amber">{Number(squad.multiplier).toFixed(1)}x</span></div>
          <p className="mt-2 text-3xl font-black">{squad.squad_streak}<span className="ml-2 text-sm font-medium text-zinc-500">days together</span></p>
          <p className="mt-2 text-xs leading-5 text-zinc-500">The shared streak grows when every active member checks in. Personal progress is always yours.</p>
        </div>

        {preferences?.show_deadline_countdown !== false && <div className="xl:hidden"><DeadlineTicker deadlineHour={myMembership?.daily_deadline_hour ?? 23} completed={Boolean(mine)} notificationsEnabled={preferences?.reminders_enabled === true} /></div>}

        <div className="mt-6 flex justify-between"><h2 className="font-bold">Squad roster</h2><span className="text-xs text-zinc-500">{checkedInCount}/{members.length} checked in</span></div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {members.map((member) => {
            const proof = proofs.find((item) => item.user_id === member.user_id);
            return <div key={member.id} className="panel rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <UserAvatar name={member.profile?.display_name || member.profile?.username} username={member.profile?.username} avatarUrl={member.profile?.avatar_url} size={36} currentUser={member.user_id === user.id} />
                <div className="flex flex-col items-end">
                  <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${proof ? "bg-lime/10 text-lime" : "bg-amber/10 text-amber"}`}>{proof ? "CHECKED IN" : "PENDING"}</span>
                  {!proof && member.user_id !== user.id && <NudgeButton recipientId={member.user_id} />}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5"><p className="truncate text-sm font-semibold">{member.profile?.display_name || member.profile?.username || "Squad member"}</p>{member.profile?.username?.toLowerCase() === "koglesh" && <span className="rounded-md border border-lime/20 bg-lime/[0.07] px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-lime">FOUNDER</span>}</div>
              <p className="mt-1 line-clamp-2 min-h-8 text-xs text-zinc-500">{member.habit_title}</p>
            </div>;
          })}
        </div>

        <section className="panel mt-5 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-zinc-400"><ShieldCheck size={17} /><h3 className="text-sm font-semibold">Today&apos;s squad check-ins</h3></div>
          {!mine ? (
            <div className="mt-4 rounded-xl border border-dashed border-zinc-700 p-4 text-center">
              <LockKeyhole className="mx-auto text-zinc-500" size={22} />
              <p className="mt-2 text-sm font-semibold">Squad photos are locked</p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">Check in first to reveal today&apos;s squad photos. Photos stay private to your squad.</p>
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {proofs.map((proof) => <div key={proof.id} className="overflow-hidden rounded-xl border border-zinc-800 bg-ink">
                  {proof.signedUrl ? <ProofImage src={proof.signedUrl} isOwner={proof.user_id === user.id} verified={Boolean(proof.capture_quality_passed || (proof.vouch_count ?? 0) > 0)} /> : <div className="flex aspect-square items-center justify-center text-zinc-600"><ShieldCheck size={24} /></div>}
                  <div className="space-y-2 px-2 py-2">
                    <div className="flex items-center gap-2"><UserAvatar name={members.find((member) => member.user_id === proof.user_id)?.profile?.display_name || members.find((member) => member.user_id === proof.user_id)?.profile?.username} username={members.find((member) => member.user_id === proof.user_id)?.profile?.username} avatarUrl={members.find((member) => member.user_id === proof.user_id)?.profile?.avatar_url} size={24} currentUser={proof.user_id === user.id} /><p className="truncate text-[11px] text-zinc-400">{members.find((member) => member.user_id === proof.user_id)?.profile?.display_name || members.find((member) => member.user_id === proof.user_id)?.profile?.username || "Squad member"} · {proof.user_id === user.id ? "You" : "Checked in"}</p></div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-lime/20 bg-lime/[0.07] px-2 py-1 text-[9px] font-bold text-lime">{proof.capture_quality_passed ? "CAPTURE QUALITY PASSED" : "CHECK-IN RECORDED"}</span>
                      {Boolean(proof.vouch_count) && <span className="rounded-full border border-sky-400/20 bg-sky-400/[0.07] px-2 py-1 text-[9px] font-bold text-sky-300">PEER-WITNESSED</span>}
                    </div>
                    {proof.captured_at && <p className="text-[9px] text-zinc-600">{new Date(proof.captured_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · SHA-256 recorded</p>}
                    <VouchButton proofId={proof.id} initialCount={proof.vouch_count ?? 0} initiallyVouched={proof.vouched_by_me ?? false} isOwnProof={proof.user_id === user.id} />
                    {proof.user_id === user.id && proof.capture_quality_passed && (
                      <StreakShareModal
                        proofId={proof.id}
                        streak={profile.current_streak}
                        habitTitle={members.find((member) => member.user_id === user.id)?.habit_title || "My daily habit"}
                        squadName={squad.name}
                        multiplier={Number(squad.multiplier)}
                        initialToken={proof.share_enabled ? proof.share_token : null}
                      />
                    )}
                  </div>
                </div>)}
              </div>
              <div className="mt-4 border-t border-zinc-800 pt-3">
                <p className="text-xs font-semibold">Your share settings</p>
                <p className="mt-1 text-[11px] text-zinc-500">Public sharing is off until you create a link. You can turn it off again at any time.</p>
                <ProofShareControls proofId={mine.id} initialToken={mine.share_token} initiallyEnabled={mine.share_enabled} />
              </div>
            </>
          )}
        </section>

        <section className="panel mt-4 rounded-2xl p-4">
          <div className="flex items-center gap-2"><Users size={17} className="text-lime" /><h3 className="text-sm font-semibold">Bring your squad together</h3></div>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Share this code with people you trust. Squads are limited to four active members.</p>
          <div className="mt-3 rounded-xl bg-ink px-3 py-3 text-center font-mono text-xl font-bold tracking-[.28em] text-lime">{squad.invite_code}</div>
          <InviteButtons code={squad.invite_code} squadName={squad.name} />
          {myMembership?.role === "owner" && (
            <SquadDiscoveryControls
              squadId={squad.id}
              initiallyPublic={Boolean(squad.is_public)}
              initialCategory={squad.category || "Builders"}
            />
          )}
        </section>

        {!mine && <Link href="/verify" className="fixed bottom-6 left-1/2 z-20 flex w-[calc(100%-2.5rem)] max-w-[calc(28rem-2.5rem)] -translate-x-1/2 items-center justify-center gap-2 rounded-2xl bg-lime py-4 font-black text-ink shadow-glow active:scale-[.99]"><Camera size={19} /> SNAP PROOF</Link>}
      </>
    )}
  </main>;
}
