import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

type CookieUpdate = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

function redirectWithCookies(url: URL, updates: CookieUpdate[]) {
  const redirectResponse = NextResponse.redirect(url);

  // Keep Supabase's full cookie options when a session refresh and redirect
  // happen in the same request.
  for (const { name, value, options } of updates) {
    redirectResponse.cookies.set(name, value, options);
  }

  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return response;

  const cookieUpdates = new Map<string, CookieUpdate>();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values: CookieUpdate[]) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => {
          cookieUpdates.set(name, { name, value, options });
          response.cookies.set(name, value, options);
        });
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
    return redirectWithCookies(new URL("/auth", request.url), [...cookieUpdates.values()]);
  }

  // Keep /auth accessible even when a session already exists. The previous
  // automatic redirect made the Sign In link jump straight into the dashboard.
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)"],
};
