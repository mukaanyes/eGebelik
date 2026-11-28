import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { AuthShell } from "@/components/auth-shell";
import { ResetRequestForm } from "@/features/auth/components/reset-request-form";
import type { Locale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";

export default function ResetPasswordPage({ params }: PageProps<"/[locale]/reset-password">) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations("auth.resetPassword");

  return (
    <AuthShell title={t("title")} intro={t("intro")}>
      <ResetRequestForm />
      <Link href="/login" className="text-sm underline">
        {t("backToLogin")}
      </Link>
    </AuthShell>
  );
}
