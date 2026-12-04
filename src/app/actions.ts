"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const missionTags = ["Exam Grind", "5AM Club", "75-Day Focus", "Fitness", "Builder Sprint", "Consistency"] as const;
const createInput = z.object({
  name: z.string().trim().min(2).max(48),
  duration: z.coerce.number().refine((value) => [7, 14, 30].includes(value)),
  habit: z.string().trim().min(3).max(120),
  deadline: z.coerce.number().int().min(0).max(23),
  missionTag: z.enum(missionTags).default("Consistency"),
  charterWeeklyTarget: z.coerce.number().int().min(4).max(7).default(6),
  charterPromise: z.string().trim().min(12).max(280).default("One person's bad day never erases everyone else's streak. We focus on bounce-back speed."),
});
const joinInput = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/),
  habit: z.string().trim().min(3).max(120),
});

export async function createSquadAction(form: FormData): Promise<void> {
  const parsed = createInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/dashboard?error=Check%20your%20squad%20details");
  const db = await createClient();
  if (!db) redirect("/dashboard?error=Database%20is%20not%20configured");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await db.rpc("create_squad_with_charter", {
    p_name: parsed.data.name,
    p_duration: parsed.data.duration,
    p_habit: parsed.data.habit,
    p_deadline: parsed.data.deadline,
    p_mission_tag: parsed.data.missionTag,
    p_charter_weekly_target: parsed.data.charterWeeklyTarget,
    p_charter_promise: parsed.data.charterPromise,
  });
  if (error) redirect("/dashboard?error=" + encodeURIComponent(error.message));
  revalidatePath("/dashboard");
  revalidatePath("/squads");
  redirect("/dashboard");
}

export async function updateSquadMissionTagAction(form: FormData): Promise<void> {
  const squadId = z.string().uuid().safeParse(form.get("squadId"));
  const missionTag = z.enum(missionTags).safeParse(form.get("missionTag"));
  if (!squadId.success || !missionTag.success) redirect("/squads?error=Invalid%20mission%20tag");
  const db = await createClient();
  if (!db) redirect("/squads?error=Database%20is%20not%20configured");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await db.rpc("update_squad_mission_tag", {
    p_squad_id: squadId.data,
    p_mission_tag: missionTag.data,
  });
  if (error) redirect("/squads?error=" + encodeURIComponent(error.message));
  revalidatePath("/dashboard");
  revalidatePath("/squads");
  redirect("/squads");
}

export async function joinSquadAction(form: FormData): Promise<void> {
  const parsed = joinInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/dashboard?error=Enter%20a%20valid%20invite%20code%20and%20habit");
  const db = await createClient();
  if (!db) redirect("/dashboard?error=Database%20is%20not%20configured");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/auth");
  const { error } = await db.rpc("join_squad_by_code", {
    p_invite_code: parsed.data.code,
    p_habit: parsed.data.habit,
  });
  if (error) redirect("/dashboard?error=" + encodeURIComponent(error.message));
  revalidatePath("/dashboard");
  revalidatePath("/squads");
  redirect("/dashboard");
}
