import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { InviteOpenTracker } from "@/components/squad/InviteOpenTracker";
import { getPublicResilienceInvite } from "@/lib/resilience-invite";

const BASE_URL = "https://vowly-ochre.vercel.app";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const invite = await getPublicResilienceInvite(code);
  if (!invite) {
    return {
      title: "Squad invite unavailable · VOWLY",
      robots: { index: false, follow: false },
    };
  }

  const title = "Join " + invite.squad_name + " on VOWLY";
  const description = "A private " + invite.charter_duration_days + "-day squad with " +
    invite.open_spots + " places open. Build consistency with people beside you.";

  return {
    title,
    description,
    alternates: { canonical: BASE_URL + "/invite/" + code },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      url: BASE_URL + "/invite/" + code,
      siteName: "VOWLY",
      title,
      description,
      images: [{
        url: BASE_URL + "/invite/" + code + "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "A private VOWLY squad invitation",
      }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [BASE_URL + "/invite/" + code + "/opengraph-image"],
    },
  };
}

export default async function ResilienceInvitePage({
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

  const [invite, db] = await Promise.all([
    getPublicResilienceInvite(code),
    createClient(),
  ]);
  if (!invite || !db) notFound();

  const { data: authData } = await db.auth.getUser();
  const full = invite.open_spots <= 0;
  const acceptHref = "/auth?resilience_invite=" + encodeURIComponent(code);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-10 text-[#111315]">
      <InviteOpenTracker code={code} />
      <div className="w-full max-w-lg">
        <header className="mb-6 flex items-center justify-between">
          <Link href="/" className="text-lg font-black tracking-[.18em]">VOWLY<span className="text-[#D95D39]">.</span></Link>
          <span className="rounded-full border border-[#D95D39]/20 bg-[#D95D39]/[0.06] px-3 py-1.5 text-[9px] font-bold tracking-[.15em] text-[#A84123]">PRIVATE SQUAD INVITE</span>
        </header>

        <section className="overflow-hidden rounded-[28px] border border-[#111315]/[0.08] bg-white shadow-[0_24px_80px_rgba(17,19,21,.08)]">
          <div className="bg-[radial-gradient(ellipse_at_50%_0%,rgba(217,93,57,.12),transparent_65%)] px-6 pb-7 pt-8 text-center">
            <p className="text-[10px] font-black tracking-[.2em] text-[#A84123]">A FRIEND SAVED YOU A PLACE</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight">{invite.squad_name}</h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#525866]">A small private circle for real habits, steady check-ins and support on the days that feel harder.</p>
            <div className="mx-auto mt-6 flex max-w-xs items-center gap-3 rounded-2xl border border-[#111315]/[0.07] bg-white p-3 text-left">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F3F2EE] text-lg font-black text-[#A84123]">
                {invite.inviter_avatar
                  ? <Image src={invite.inviter_avatar} alt="" width={48} height={48} unoptimized className="h-full w-full object-cover" />
                  : invite.inviter_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold">{invite.inviter_name}</p>
                <p className="mt-1 text-[10px] text-[#868C98]">Invited you to join their squad</p>
              </div>
              <span className="shrink-0 rounded-full bg-[#F3F2EE] px-2 py-1 text-[9px] font-bold tabular-nums text-[#A84123]">{invite.inviter_streak} day streak</span>
            </div>
          </div>

          <div className="border-t border-[#111315]/[0.07] p-5 sm:p-6">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[#111315]/[0.07] bg-[#FAF9F6] p-3">
                <p className="text-[9px] font-bold tracking-[.12em] text-[#868C98]">SQUAD SIZE</p>
                <p className="mt-1 font-mono text-xl font-extrabold tabular-nums">{invite.member_count}<span className="text-sm text-[#868C98]"> / 4</span></p>
                <p className="mt-0.5 text-[9px] text-[#525866]">{invite.open_spots} open spots</p>
              </div>
              <div className="rounded-xl border border-[#111315]/[0.07] bg-[#FAF9F6] p-3">
                <p className="text-[9px] font-bold tracking-[.12em] text-[#868C98]">SQUAD CYCLE</p>
                <p className="mt-1 font-mono text-xl font-extrabold tabular-nums">{invite.charter_duration_days}<span className="text-sm text-[#868C98]"> days</span></p>
                <p className="mt-0.5 text-[9px] text-[#525866]">{invite.charter_weekly_target} of 7 days each week</p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#D95D39]/15 bg-[#FAF9F6] p-4">
              <div className="flex items-center gap-2 text-[#D95D39]">
                <ShieldCheck size={17} strokeWidth={1.75} />
                <p className="text-[9px] font-extrabold tracking-[.15em]">THE SQUAD COMMITMENT PACT</p>
              </div>
              <p className="mt-3 text-sm font-semibold leading-6 text-[#33383F]">“{invite.charter_promise}”</p>
              <p className="mt-3 text-[10px] leading-5 text-[#868C98]">Every member protects their own progress and supports the people beside them.</p>
            </div>

            <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold text-[#525866]">
              <Users size={14} strokeWidth={1.75} />
              {invite.mission_tag || "Daily practice"}
              <span>·</span>
              Private invite link
            </div>
            {errorCode === "full" && <p role="alert" className="mt-4 rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.06] p-3 text-xs text-[#A84123]">This squad is currently full. Ask the inviter when a place becomes available.</p>}
            {errorCode === "unavailable" && <p role="alert" className="mt-4 rounded-xl border border-[#D95D39]/20 bg-[#D95D39]/[0.06] p-3 text-xs text-[#A84123]">This invite is no longer available.</p>}

            {full ? (
              <div aria-disabled="true" className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-[#B5ADA5] px-4 py-3 text-sm font-extrabold text-white">
                Squad is full
              </div>
            ) : authData.user ? (
              <form action={"/invite/" + encodeURIComponent(code) + "/accept"} method="post">
                <button type="submit" className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-sm font-extrabold text-white transition active:translate-y-[2px] active:border-b">
                  Accept Invite & Join Squad <ArrowRight size={16} strokeWidth={1.75} />
                </button>
              </form>
            ) : (
              <Link
                href={acceptHref}
                className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#A84123] bg-[#D95D39] px-4 py-3 text-sm font-extrabold text-white transition active:translate-y-[2px] active:border-b"
              >
                Accept Invite & Join Squad <ArrowRight size={16} strokeWidth={1.75} />
              </Link>
            )}
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[9px] leading-5 text-[#868C98]">
              <CheckCircle2 size={12} strokeWidth={1.75} /> Your proof photos stay inside your squad unless you choose otherwise.
            </p>
          </div>
        </section>
        <footer className="architectural-footer mt-5">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</footer>
      </div>
    </main>
  );
}
