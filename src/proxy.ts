import { type NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { isPublicPath, stripLocale } from "./lib/auth/paths";
import { refreshSession } from "./lib/supabase/proxy";

const intl = createIntlMiddleware(routing);

// 1. Locale detection (URL prefix → NEXT_LOCALE cookie → Accept-Language → tr).
// 2. Supabase session refresh on the same response.
// 3. Optimistic redirect to login. Layouts still verify the user on the server.
export async function proxy(request: NextRequest) {
  const response = intl(request);
  if (response.headers.has("location")) return response;

  const { hasSession } = await refreshSession(request, response);
  const { pathname } = request.nextUrl;

  if (!hasSession && !isPublicPath(pathname)) {
    const locale = pathname.split("/")[1] || routing.defaultLocale;
    const login = new URL(`/${locale}/login`, request.url);
    const next = stripLocale(pathname);
    if (next !== "/") login.searchParams.set("next", next);
    const redirect = NextResponse.redirect(login);
    // Keep any cookies Supabase cleared or refreshed while checking the session.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  // Skip API routes, the auth link handler, Next internals and files with an extension.
  matcher: "/((?!api|auth|_next|_vercel|.*\\..*).*)",
};
