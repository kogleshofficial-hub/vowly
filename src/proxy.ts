import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

function redirectWithCookies(url: URL, response: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);

  // Supabase may refresh the session while getUser() runs. Preserve those
  // Set-Cookie headers when this request also needs a redirect.
  response.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return response;

  type CookieUpdate = {
    name: string;
    value: string;
    options?: Parameters<typeof response.cookies.set>[2];
  };

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values: CookieUpdate[]) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;

  if (
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/verify") ||
      pathname.startsWith("/leaderboard")) &&
    !user
  ) {
    return redirectWithCookies(new URL("/auth", request.url), response);
  }

  if (pathname === "/auth" && user) {
    const duel = request.nextUrl.searchParams.get("duel");
    const invite = request.nextUrl.searchParams.get("invite");
    const target = duel && /^[a-z0-9]{6}$/i.test(duel)
      ? `/duel/${encodeURIComponent(duel.toUpperCase())}/accept`
      : invite && /^[a-z0-9]{6}$/i.test(invite)
        ? `/dashboard?invite=${encodeURIComponent(invite.toUpperCase())}`
        : "/dashboard";

    return redirectWithCookies(new URL(target, request.url), response);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)"],
};
