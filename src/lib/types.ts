export type RankTier = "Initiate" | "Ironclad" | "Relentless" | "Mythic";
export type Profile = { id: string; username: string; avatar_url: string | null; xp_points: number; current_streak: number; longest_streak: number; rank_tier: RankTier; display_name?: string; bio?: string };
export type Squad = { id: string; name: string; invite_code: string; duration_days: 7 | 14 | 30; squad_streak: number; multiplier: number; status: string; is_public?: boolean; category?: "Study & Exams" | "5AM Club" | "Fitness" | "Builders" };
export type SquadMember = { id: string; squad_id: string; user_id: string; habit_title: string; daily_deadline_hour: number; role: string; status: string; profile?: Pick<Profile, "id" | "username" | "avatar_url" | "rank_tier" | "display_name" | "bio"> };
export type DailyProof = { id: string; squad_id: string; user_id: string; image_url: string; xp_earned: number; proof_date: string; proof_hash?: string | null; captured_at?: string | null; capture_quality_passed?: boolean };
export const rankForXp = (xp: number): RankTier => xp >= 2100 ? "Mythic" : xp >= 1400 ? "Relentless" : xp >= 700 ? "Ironclad" : "Initiate";
