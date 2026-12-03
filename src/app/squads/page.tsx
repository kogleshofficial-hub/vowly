import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { InviteButtons } from "@/components/squad-tools";
import { UserAvatar } from "@/components/ui/UserAvatar";

export default async function SquadsPage() {
  const db = await createClient();
  if (!db) redirect("/auth");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");

  const { data: membership } = await db
    .from("squad_members")
    .select("squad_id,habit_title,daily_deadline_hour,role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return (
      <div className="w-full">
        <p className="text-[10px] font-bold tracking-[.18em] text-lime">YOUR PEOPLE</p>
        <h1 className="mt-2 text-3xl font-black">My squads</h1>
        <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#111114] p-6 text-center">
          <Users size={26} className="mx-auto text-zinc-500" />
          <h2 className="mt-4 text-base font-bold">Start with a small squad</h2>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Create a squad or join a group using an invite code. Squads support up to four active members.</p>
          <Link href="/dashboard" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-lime px-5 py-3 text-xs font-bold text-ink">
            Set up your squad <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  const [{ data: squad }, { data: members }] = await Promise.all([
    db.from("squads").select("*").eq("id", membership.squad_id).single(),
    db.from("squad_members").select("user_id,habit_title,role").eq("squad_id", membership.squad_id).eq("status", "active"),
  ]);

  if (!squad) redirect("/dashboard");

  const memberIds = (members ?? []).map((member) => member.user_id);
  const [peers, proofs] = await Promise.all([
    db.from("squad_peer_profiles").select("user_id,username,display_name,avatar_url,rank_tier").in("user_id", memberIds),
    db.from("daily_proofs").select("user_id").eq("squad_id", squad.id).eq("proof_date", new Date().toISOString().slice(0, 10)),
  ]);
  const profileMap = new Map((peers.data ?? []).map((profile) => [profile.user_id, profile]));
  const verified = new Set((proofs.data ?? []).map((proof) => proof.user_id));

  return (
    <div className="w-full">
      <header>
        <p className="text-[10px] font-bold tracking-[.18em] text-lime">YOUR PEOPLE</p>
        <h1 className="mt-2 text-3xl font-black">{squad.name}</h1>
        <p className="mt-2 text-sm text-zinc-500">{(members ?? []).length} of 4 members · {squad.duration_days}-day squad</p>
      </header>
      <section className="mt-6 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-wider text-amber">SHARED STREAK</p>
            <p className="mt-1 text-3xl font-black">{squad.squad_streak} days</p>
          </div>
          <p className="font-mono text-xl font-bold text-amber">{Number(squad.multiplier).toFixed(1)}x</p>
        </div>
        <div className="mt-5 space-y-3">
          {(members ?? []).map((member) => {
            const profile = profileMap.get(member.user_id);
            return (
              <div key={member.user_id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] p-3">
                <UserAvatar name={profile?.display_name || profile?.username} username={profile?.username} avatarUrl={profile?.avatar_url} size={36} currentUser={member.user_id === user.id} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{(profile?.display_name || profile?.username || "Squad member") + (member.user_id === user.id ? " · You" : "")}</p>
                  <p className="mt-1 truncate text-[10px] text-zinc-500">{member.habit_title}</p>
                </div>
                <span className={verified.has(member.user_id) ? "text-[9px] font-bold text-lime" : "text-[9px] font-bold text-amber"}>
                  {verified.has(member.user_id) ? "VERIFIED" : "PENDING"}
                </span>
              </div>
            );
          })}
        </div>
      </section>
      <section className="mt-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <p className="text-[10px] font-bold tracking-[.17em] text-zinc-500">INVITE CODE</p>
        <p className="mt-2 text-center font-mono text-3xl font-black tracking-[.28em] text-lime">{squad.invite_code}</p>
        <InviteButtons code={squad.invite_code} squadName={squad.name} />
      </section>
      <Link href="/dashboard" className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 px-4 py-3 text-xs font-semibold text-zinc-300">
        Open squad feed <ArrowUpRight size={15} />
      </Link>
    </div>
  );
}
