"use server";

import type { AuthError } from "@supabase/supabase-js";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { redirect } from "@/i18n/navigation";
import { CONSENT_DOCUMENT_VERSION, requiredConsentsForRole } from "@/lib/auth/consents";
import { safeNextPath } from "@/lib/auth/paths";
import { homePathForRole } from "@/lib/auth/roles";
import { getSessionContext } from "@/lib/auth/session";
import { getServerEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { ConsentType } from "@/types/database";
import {
  type AuthErrorKey,
  consentSchema,
  firstErrorKey,
  type FormState,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
} from "./schemas";

function authErrorKey(error: AuthError): AuthErrorKey {
  switch (error.code) {
    case "invalid_credentials":
      return "invalidCredentials";
    case "email_not_confirmed":
      return "emailNotConfirmed";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "rateLimited";
    case "weak_password":
      return "passwordTooShort";
    default:
      return "generic";
  }
}

const confirmUrl = () => `${getServerEnv().SITE_URL}/auth/confirm`;

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstErrorKey(parsed.error) };
  const { email, password, fullName, role, locale } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: confirmUrl(),
      // Read by the handle_new_user trigger, which re-validates the role.
      data: { role, preferred_locale: locale, full_name: fullName ?? null },
    },
  });
  // An already registered email returns no error on purpose (no account enumeration).
  if (error) return { error: authErrorKey(error) };

  return redirect({ href: "/check-email", locale: locale as Locale });
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstErrorKey(parsed.error) };
  const { email, password, locale, next } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authErrorKey(error) };

  const ctx = await getSessionContext();
  const href = safeNextPath(next) ?? (ctx ? homePathForRole(ctx.profile.role) : "/");
  return redirect({ href, locale: locale as Locale });
}

export async function signOut(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const raw = formData.get("locale");
  redirect({
    href: "/login",
    locale: typeof raw === "string" && isLocale(raw) ? raw : defaultLocale,
  });
}

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstErrorKey(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: confirmUrl(),
  });
  if (error && authErrorKey(error) === "rateLimited") return { error: "rateLimited" };
  // Same answer whether or not the email exists.
  return { done: true };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = updatePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstErrorKey(parsed.error) };
  const locale = parsed.data.locale as Locale;

  const ctx = await getSessionContext();
  if (!ctx) return redirect({ href: "/login", locale });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authErrorKey(error) };

  return redirect({ href: homePathForRole(ctx.profile.role), locale });
}

export async function giveConsents(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = consentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "generic" };
  const locale = parsed.data.locale as Locale;

  const ctx = await getSessionContext();
  if (!ctx) return redirect({ href: "/login", locale });

  const given: Record<ConsentType, boolean> = {
    kvkk_notice: parsed.data.kvkk_notice,
    explicit_health: parsed.data.explicit_health,
    marketing: parsed.data.marketing,
  };
  const required = requiredConsentsForRole(ctx.profile.role);
  if (required.some((type) => !given[type])) return { error: "consentRequired" };

  const rows = (Object.keys(given) as ConsentType[])
    .filter((type) => given[type])
    .map((type) => ({ type, document_version: CONSENT_DOCUMENT_VERSION, locale }));

  const supabase = await createClient();
  for (const row of rows) {
    const { error } = await supabase.from("consents").insert(row);
    // 23505 = an active consent for this version already exists; that is fine.
    if (error && error.code !== "23505") return { error: "generic" };
  }

  return redirect({ href: homePathForRole(ctx.profile.role), locale });
}
