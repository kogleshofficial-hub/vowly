import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await params;
  const code = rawCode.toUpperCase();
  const origin = new URL(request.url).origin;

  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return NextResponse.redirect(new URL("/", origin));
  }

  const db = await createClient();
  if (!db) return NextResponse.redirect(new URL("/auth", origin));
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL(`/auth?duel=${encodeURIComponent(code)}`, origin));
  }

  const { data: existing } = await db
    .from("squad_members")
    .select("squad_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (existing) {
    const { data: currentSquad } = await db
      .from("squads")
      .select("invite_code")
      .eq("id", existing.squad_id)
      .maybeSingle();
    if (currentSquad?.invite_code === code) {
      return NextResponse.redirect(new URL("/dashboard", origin));
    }
    return NextResponse.redirect(new URL(`/duel/${code}?error=already-in-squad`, origin));
  }

  const { error } = await db.rpc("accept_squad_duel", { p_code: code });
  if (error) {
    const destination = error.code === "23514"
      ? `/duel/${code}?error=full`
      : `/duel/${code}?error=unavailable`;
    return NextResponse.redirect(new URL(destination, origin));
  }

  return NextResponse.redirect(new URL("/dashboard", origin));
}
