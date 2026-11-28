import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { UpdatePasswordForm } from "@/features/auth/components/update-password-form";
import type { Locale } from "@/i18n/config";
import { requireSignedIn } from "@/lib/auth/session";

// Reached from the recovery email link, which signs the user in first.
export const instant = false;

export default async function UpdatePasswordPage({
  params,
}: PageProps<"/[locale]/reset-password/update">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  await requireSignedIn(locale);
  const t = await getTranslations({ locale, namespace: "auth.updatePassword" });

  return (
    <AuthShell title={t("title")}>
      <UpdatePasswordForm />
    </AuthShell>
  );
}
