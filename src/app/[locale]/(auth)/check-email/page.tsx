import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { AuthShell } from "@/components/auth-shell";
import type { Locale } from "@/i18n/config";

export default function CheckEmailPage({ params }: PageProps<"/[locale]/check-email">) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations("auth.checkEmail");
  return (
    <AuthShell title={t("title")} intro={t("body")}>
      {null}
    </AuthShell>
  );
}
