import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import type { Database } from "@/types/database";

/**
 * Refreshes the Supabase session cookie on `response` and reports whether a valid session exists.
 * Only an optimistic check: layouts re-verify the user on the server (src/lib/auth/session.ts).
 */
export async function refreshSession(
  request: NextRequest,
  response: NextResponse,
): Promise<{ hasSession: boolean }> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return { hasSession: false };

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  return { hasSession: Boolean(data?.claims?.sub) };
}
