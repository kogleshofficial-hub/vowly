import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type PublicResilienceInvite = {
  invite_code: string;
  squad_name: string;
  inviter_name: string;
  inviter_avatar: string | null;
  inviter_streak: number;
  member_count: number;
  open_spots: number;
  charter_duration_days: number;
  charter_weekly_target: number;
  charter_promise: string;
  mission_tag: string;
};

export const getPublicResilienceInvite = cache(async (rawCode: string): Promise<PublicResilienceInvite | null> => {
  const code = rawCode.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return null;

  const db = await createClient();
  if (!db) return null;

  const { data, error } = await db.rpc("get_public_resilience_invite", { p_code: code });
  if (error || !data) return null;

  const rows = data as PublicResilienceInvite[];
  const invite = rows[0];
  if (!invite) return null;

  return {
    invite_code: code,
    squad_name: String(invite.squad_name ?? "Private squad").slice(0, 64),
    inviter_name: String(invite.inviter_name ?? "A VOWLY member").slice(0, 40),
    inviter_avatar: invite.inviter_avatar ?? null,
    inviter_streak: Math.max(0, Number(invite.inviter_streak) || 0),
    member_count: Math.max(0, Math.min(4, Number(invite.member_count) || 0)),
    open_spots: Math.max(0, Math.min(4, Number(invite.open_spots) || 0)),
    charter_duration_days: Math.max(1, Math.min(365, Number(invite.charter_duration_days) || 30)),
    charter_weekly_target: Math.max(1, Math.min(7, Number(invite.charter_weekly_target) || 5)),
    charter_promise: String(invite.charter_promise ?? "").slice(0, 280),
    mission_tag: String(invite.mission_tag ?? "Daily practice").slice(0, 36),
  };
});
