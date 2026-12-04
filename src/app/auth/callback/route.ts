import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeDestination(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  return value;
}

function authErrorRedirect(origin: string, code: string, detail?: string) {
  const target = new URL("/auth", origin);
  target.searchParams.set("error", code);
  if (detail) target.searchParams.set("description", detail.slice(0, 360));
  return NextResponse.redirect(target);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  let next = safeDestination(url.searchParams.get("next"));
  const providerError = url.searchParams.get("error");
  if (providerError) {
    const detail = url.searchParams.get("error_description") || providerError;
    return authErrorRedirect(url.origin, "oauth", detail.replace(/\+/g, " "));
  }

  const code = url.searchParams.get("code");
  if (!code) return authErrorRedirect(url.origin, "missing_code");

  const supabase = await createClient();
  if (!supabase) return authErrorRedirect(url.origin, "configuration");

  try {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) return authErrorRedirect(url.origin, "confirmation", exchangeError.message);

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return authErrorRedirect(url.origin, "confirmation", userError?.message);

    const metadata = user.user_metadata ?? {};
    const displayName =
      (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
      (typeof metadata.name === "string" && metadata.name.trim()) ||
      null;
    const avatarUrl =
      (typeof metadata.avatar_url === "string" && metadata.avatar_url) ||
      (typeof metadata.picture === "string" && metadata.picture) ||
      null;

    const { error: profileError } = await supabase.rpc("ensure_vowly_profile", {
      p_display_name: displayName,
      p_avatar_url: avatarUrl,
    });
    if (profileError) {
      return authErrorRedirect(url.origin, "profile", profileError.message);
    }

    const resilienceInvite = next.match(/^\/invite\/([A-Z0-9]{6})\/accept$/i);
    if (resilienceInvite) {
      const { error: inviteError } = await supabase.rpc("accept_squad_resilience_invite", {
        p_code: resilienceInvite[1].toUpperCase(),
      });
      if (inviteError) {
        const failure = new URL("/invite/" + resilienceInvite[1].toUpperCase(), url.origin);
        failure.searchParams.set("error", inviteError.code === "23514" ? "full" : "unavailable");
        return NextResponse.redirect(failure);
      }
      next = "/dashboard";
    }

    const response = NextResponse.redirect(new URL(next, url.origin));
    response.cookies.set("vowly_instant_demo", "", {
      path: "/",
      maxAge: 0,
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
    return response;
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Authentication confirmation failed.";
    return authErrorRedirect(url.origin, "confirmation", detail);
  }
}
