export type AccentColor =
  | "#A3E635"
  | "#F59E0B"
  | "#60A5FA"
  | "#C084FC"
  | "#FB7185";

export type FeedFilter = "squad" | "public" | "following";

export interface VowlyProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  xp_points: number;
  current_streak: number;
  longest_streak: number;
  rank_tier: string;
  grace_shields?: number;
  consecutive_days_toward_shield?: number;
}

export interface VowlyPreferences {
  user_id?: string;
  display_name: string;
  bio: string;
  primary_habit: string;
  avatar_accent: AccentColor;
  profile_visibility: boolean;
  auto_blur_squad_proofs: boolean;
  show_deadline_countdown: boolean;
  daily_deadline_hour: number;
  reminders_enabled: boolean;
  timezone?: string;
  reminder_time?: string;
  buddy_notifications_enabled?: boolean;
  buddy_quiet_hours_start?: string;
  buddy_quiet_hours_end?: string;
}

export interface VowlyProfileSettings {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string | null;
  primaryHabit: string;
  isPublic: boolean;
  blurProofs: boolean;
  deadlineHour: number;
  avatarAccent: AccentColor;
  showDeadlineCountdown: boolean;
  remindersEnabled: boolean;
}

export interface VowlySquadMember {
  userId: string;
  username: string;
  displayName?: string;
  avatarUrl: string | null;
  habitTitle: string;
  verifiedToday: boolean;
  role: "owner" | "member";
}

export interface VowlySquad {
  id: string;
  name: string;
  inviteCode: string;
  streak: number;
  multiplier: number;
  deadlineHour: number;
  completedToday: boolean;
  members: VowlySquadMember[];
}

export interface LeaderboardEntry {
  rank_position: number;
  username: string;
  avatar_url: string | null;
  xp_points: number;
  current_streak: number;
  rank_tier: string;
  is_current_user: boolean;
}

export interface PublicCommunityEntry {
  username: string;
  display_name: string;
  avatar_url: string | null;
  xp_earned: number;
  proof_date: string;
  current_streak: number;
  rank_tier: string;
  created_at: string;
}

export interface HeatmapDay {
  date: string;
  completed: boolean;
  xpEarned: number;
  habit: string | null;
}

export interface DemoProfile {
  id: string;
  username: string;
  displayName: string;
  streak: number;
  xp: number;
  status: "verified" | "pending";
  demoOnly: true;
}

export interface DemoSquad {
  name: string;
  streak: number;
  multiplier: number;
  inviteCode: string;
  members: DemoProfile[];
  demoOnly: true;
}
