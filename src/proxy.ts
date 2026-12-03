import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Refresh Supabase cookies only. Route navigation is handled by the page
 * layouts and the client auth flow. This proxy intentionally never redirects.
 */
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

  try {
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

    // getUser refreshes expired sessions and writes any refreshed cookies.
    // It does not decide where the browser should navigate.
    await supabase.auth.getUser();
  } catch (error) {
    console.warn("VOWLY auth cookie refresh was skipped.", error);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)"],
};
