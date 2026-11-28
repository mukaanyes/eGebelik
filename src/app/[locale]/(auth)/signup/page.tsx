import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { AuthShell } from "@/components/auth-shell";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import type { Locale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";

export default function SignUpPage({ params }: PageProps<"/[locale]/signup">) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations("auth.signup");

  return (
    <AuthShell title={t("title")} intro={t("intro")}>
      <SignUpForm />
      <p className="text-sm">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-medium underline">
          {t("loginLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
