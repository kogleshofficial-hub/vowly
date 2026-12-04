import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type PublicShareCard = {
  username: string;
  xp_earned: number;
  proof_date: string;
  current_streak: number;
  rank_tier: string;
};

const TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const getPublicShareCard = cache(async (token: string): Promise<PublicShareCard | null> => {
  if (!TOKEN_PATTERN.test(token)) return null;

  const db = await createClient();
  if (!db) return null;

  const { data, error } = await db.rpc("get_public_share_card", { p_token: token });
  if (error || !data) return null;

  const payload = data as PublicShareCard[] | PublicShareCard;
  const row = Array.isArray(payload) ? payload[0] : payload;
  if (!row) return null;

  return {
    username: String(row.username ?? "VOWLY member").slice(0, 40),
    xp_earned: Math.max(0, Number(row.xp_earned) || 0),
    proof_date: String(row.proof_date ?? ""),
    current_streak: Math.max(0, Number(row.current_streak) || 0),
    rank_tier: String(row.rank_tier ?? "Member").slice(0, 24),
  };
});
