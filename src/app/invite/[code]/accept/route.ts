import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return NextResponse.redirect(new URL("/squads", request.url), 303);
  }

  const db = await createClient();
  if (!db) return NextResponse.redirect(new URL("/auth", request.url), 303);
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/auth?resilience_invite=" + encodeURIComponent(code), request.url), 303);
  }

  const { error } = await db.rpc("accept_squad_resilience_invite", { p_code: code });
  if (error) {
    const reason = error.code === "23514" ? "full" : "unavailable";
    return NextResponse.redirect(new URL("/invite/" + encodeURIComponent(code) + "?error=" + reason, request.url), 303);
  }

  revalidatePath("/dashboard");
  revalidatePath("/squads");
  return NextResponse.redirect(new URL("/dashboard", request.url), 303);
}
