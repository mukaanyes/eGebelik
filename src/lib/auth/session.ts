import "server-only";
import type { User } from "@supabase/supabase-js";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ConsentType, Database, UserRole } from "@/types/database";
import { missingConsents } from "./consents";
import { homePathForRole } from "./roles";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export interface SessionContext {
  user: User;
  profile: Profile;
  missingConsents: ConsentType[];
}

/** Verified user, profile and consent state for this request (deduplicated per render). */
export const getSessionContext = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  // getUser() validates the session with the Auth server; never trust cookie contents alone.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: consents }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("consents").select("type, document_version, revoked_at").eq("user_id", user.id),
  ]);
  if (!profile) return null;

  return { user, profile, missingConsents: missingConsents(profile.role, consents ?? []) };
});

/** Signed in, any role, consents not checked (used by the consent page itself). */
export async function requireSignedIn(locale: Locale): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) return redirect({ href: "/login", locale });
  return ctx;
}

/** Signed in, required consents given and role allowed; otherwise redirects. */
export async function requireAppUser(
  locale: Locale,
  allowedRoles: readonly UserRole[],
): Promise<SessionContext> {
  const ctx = await requireSignedIn(locale);
  if (ctx.missingConsents.length > 0) return redirect({ href: "/consent", locale });
  if (!allowedRoles.includes(ctx.profile.role)) {
    return redirect({ href: homePathForRole(ctx.profile.role), locale });
  }
  return ctx;
}
