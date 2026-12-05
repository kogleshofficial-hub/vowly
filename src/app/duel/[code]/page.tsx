import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, Flame, ShieldCheck, Users, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

type DuelInvite = {
  invite_code: string;
  challenger_name: string;
  challenger_avatar: string | null;
  challenger_streak: number;
  squad_name: string;
  squad_streak: number;
  squad_duration: number;
  member_count: number;
  habit_title: string;
};

type RecruitmentMember = {
  mission_tag: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  habit_title: string;
};

export default async function DuelInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { code: rawCode } = await params;
  const { error: errorCode } = await searchParams;
  const code = rawCode.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) notFound();

  const db = await createClient();
  if (!db) notFound();
  const [{ data, error }, { data: authData }, { data: recruitmentRows }] = await Promise.all([
    db.rpc("get_public_duel_invite", { p_code: code }),
    db.auth.getUser(),
    db.rpc("get_public_squad_recruitment", { p_code: code }),
  ]);
  const payload = data as DuelInvite[] | DuelInvite | null;
  const invite = Array.isArray(payload) ? payload[0] : payload;
  if (error || !invite) notFound();
  const recruitmentMembers = (recruitmentRows ?? []) as RecruitmentMember[];
  const missionTag = recruitmentMembers[0]?.mission_tag || "Daily Practice";

  const acceptHref = authData.user
    ? `/duel/${code}/accept`
    : `/auth?duel=${encodeURIComponent(code)}`;
  const full = invite.member_count >= 4;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 py-10 text-white">
      <div className="w-full max-w-lg">
        <header className="mb-7 flex items-center justify-between">
          <Link href="/" className="text-lg font-black tracking-[.2em]">VOWLY<span className="text-lime">.</span></Link>
          <span className="rounded-full border border-lime/20 bg-lime/[0.07] px-3 py-1.5 text-[9px] font-bold tracking-[.16em] text-lime">SQUAD INVITE</span>
        </header>

        <section className="overflow-hidden rounded-[2rem] border border-zinc-800 bg-[#111114] shadow-[0_24px_90px_rgba(0,0,0,0.5)]">
          <div className="bg-[radial-gradient(ellipse_at_50%_0%,rgba(163,230,53,0.18),transparent_60%)] px-6 pb-7 pt-8 text-center">
            <p className="text-[10px] font-black tracking-[.24em] text-lime">YOU&apos;VE BEEN CHALLENGED</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight">Your next {invite.squad_duration} days start here.</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-400">A friend has made a promise. Join their squad and keep the chain moving together.</p>
            <span className="mt-4 inline-flex rounded-full border border-[#D95D39]/20 bg-[#D95D39]/[0.07] px-3 py-1.5 text-[9px] font-bold tracking-[.15em] text-[#B94B2D]">{missionTag.toUpperCase()}</span>
            <p className="mt-3 text-[10px] font-bold tracking-[.15em] text-zinc-500">{invite.member_count}/4 SPOTS FILLED · {Math.max(0, 4 - invite.member_count)} {invite.member_count === 3 ? "SPOT" : "SPOTS"} LEFT</p>

            <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="rounded-2xl border border-zinc-700 bg-black/30 p-4">
                <div className="mx-auto flex h-[66px] w-[66px] items-center justify-center overflow-hidden rounded-full border border-white/10 bg-zinc-800 text-xl font-black text-lime">
                  {invite.challenger_avatar
                    ? <Image src={invite.challenger_avatar} alt="" width={66} height={66} unoptimized className="h-full w-full object-cover" />
                    : invite.challenger_name.slice(0, 1).toUpperCase()}
                </div>
                <p className="mt-3 truncate text-sm font-bold">{invite.challenger_name}</p>
                <p className="mt-1 inline-flex items-center justify-center gap-1 text-[10px] text-amber"><Flame size={12} /> {invite.challenger_streak} day streak</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black italic text-lime">VS</p>
                <p className="mt-1 text-[8px] font-bold tracking-widest text-zinc-600">TOGETHER</p>
              </div>
              <div className="rounded-2xl border border-lime/25 bg-lime/[0.06] p-4">
                <div className="mx-auto flex h-[66px] w-[66px] items-center justify-center rounded-full border border-dashed border-lime/40 bg-lime/10"><Zap size={25} className="text-lime" /></div>
                <p className="mt-3 text-sm font-bold">You</p>
                <p className="mt-1 text-[10px] text-zinc-500">Your next streak</p>
              </div>
            </div>
          </div>

          <div className="border-t border-zinc-800 p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime/10 text-lime"><ShieldCheck size={20} /></div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-bold tracking-[.16em] text-zinc-500">THE ACTIVE SQUAD VOW</p>
                <h2 className="mt-1 truncate text-base font-black">{invite.squad_name}</h2>
              </div>
              <div className="text-right">
                <p className="text-lg font-black text-amber">{invite.squad_streak}</p>
                <p className="text-[9px] text-zinc-500">day streak</p>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-zinc-800 bg-black/20 p-4">
              <p className="text-[9px] font-bold tracking-[.14em] text-zinc-500">DAILY HABIT</p>
              <p className="mt-2 text-sm font-semibold">{invite.habit_title}</p>
              <div className="mt-3 flex items-center gap-2 text-[10px] text-zinc-500">
                <Users size={13} /> {invite.member_count}/4 members
                <span>·</span>
                {invite.squad_duration}-day squad
              </div>
            </div>
            {recruitmentMembers.length > 0 && (
              <div className="mt-4 rounded-xl border border-zinc-800 bg-black/[0.025] p-4">
                <p className="text-[9px] font-bold tracking-[.16em] text-zinc-500">REAL PEOPLE · REAL DAILY HABITS</p>
                <div className="mt-3 space-y-3">
                  {recruitmentMembers.map((member) => (
                    <div key={member.username} className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-200 bg-[#F3F2EE] text-sm font-bold text-[#B94B2D]">
                        {member.avatar_url
                          ? <Image src={member.avatar_url} alt="" width={40} height={40} unoptimized className="h-full w-full object-cover" />
                          : member.display_name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-zinc-800">{member.display_name} <span className="font-normal text-zinc-500">@{member.username}</span></p>
                        <p className="mt-0.5 truncate text-[10px] text-zinc-500">{member.habit_title}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {errorCode === "already-in-squad" && <p role="alert" className="mt-4 rounded-xl border border-amber/30 p-3 text-xs text-amber">You are already in an active squad. VOWLY supports one active squad per account.</p>}
            {errorCode === "full" && <p role="alert" className="mt-4 rounded-xl border border-amber/30 p-3 text-xs text-amber">This squad is full. Ask your friend for another invite when a place opens.</p>}
            <Link
              href={full ? (authData.user ? "/dashboard" : "/auth") : acceptHref}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#A84123] py-4 text-sm font-black transition ${full ? "bg-[#F3F2EE] text-[#525866]" : "bg-[#D95D39] text-white active:translate-y-[2px] active:border-b"}`}
            >
              {full ? "Squad Full · Start Your Own 4-Person Squad in 15 Seconds" : "Claim Last Spot & Join Squad"} {!full && <ArrowRight size={17} />}
            </Link>
            <p className="mt-4 text-center text-[10px] leading-5 text-zinc-600">Your private proof photos remain inside your squad.</p>
          </div>
        </section>
        <footer className="architectural-footer mt-6">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</footer>
      </div>
    </main>
  );
}
