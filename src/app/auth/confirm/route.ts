import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { defaultLocale, isLocale } from "@/i18n/config";
import { getServerEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Target of the links in supabase/templates/*.html. Lives outside [locale] so one URL
// can be allow-listed in Supabase Auth; the language comes from the `locale` param.
const querySchema = z.object({
  token_hash: z.string().min(1).max(512),
  type: z.enum(["email", "signup", "recovery", "email_change"]),
  locale: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const rawLocale = params.locale;
  const locale = rawLocale && isLocale(rawLocale) ? rawLocale : defaultLocale;
  // Build redirects from SITE_URL: behind the reverse proxy request.url carries the internal host.
  const siteUrl = getServerEnv().SITE_URL;
  const to = (path: string) => NextResponse.redirect(new URL(`/${locale}${path}`, siteUrl));

  const parsed = querySchema.safeParse(params);
  if (!parsed.success) return to("/login?error=linkInvalid");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    type: parsed.data.type as EmailOtpType,
    token_hash: parsed.data.token_hash,
  });
  if (error) return to("/login?error=linkInvalid");

  return parsed.data.type === "recovery" ? to("/reset-password/update") : to("");
}
