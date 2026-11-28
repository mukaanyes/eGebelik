import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { ConsentForm } from "@/features/auth/components/consent-form";
import type { Locale } from "@/i18n/config";
import { redirect } from "@/i18n/navigation";
import { requiredConsentsForRole } from "@/lib/auth/consents";
import { homePathForRole } from "@/lib/auth/roles";
import { requireSignedIn } from "@/lib/auth/session";

export const instant = false;

export default async function ConsentPage({ params }: PageProps<"/[locale]/consent">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const ctx = await requireSignedIn(locale);
  if (ctx.missingConsents.length === 0) {
    redirect({ href: homePathForRole(ctx.profile.role), locale });
  }
  const t = await getTranslations({ locale, namespace: "consent" });

  return (
    <AuthShell title={t("title")} intro={t("intro")}>
      <p className="text-xs text-muted">{t("draftNotice")}</p>
      <ConsentForm required={requiredConsentsForRole(ctx.profile.role)} />
    </AuthShell>
  );
}
