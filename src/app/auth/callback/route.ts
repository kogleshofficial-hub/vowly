import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawNext = url.searchParams.get("next") ?? "/dashboard";
  const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\")
    ? rawNext
    : "/dashboard";

  if (url.searchParams.has("error")) {
    return NextResponse.redirect(new URL("/auth?error=oauth", url.origin));
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/auth?error=missing_code", url.origin));
  }

  const supabase = await createClient();
  if (!supabase) return NextResponse.redirect(new URL("/auth?error=configuration", url.origin));

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/auth?error=confirmation", url.origin));

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
