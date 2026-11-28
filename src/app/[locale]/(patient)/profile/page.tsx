import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { Locale } from "@/i18n/config";

export default function ProfilePage({ params }: PageProps<"/[locale]/profile">) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations("common");
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <p className="text-muted">{t("comingSoon")}</p>
      <LocaleSwitcher />
      <SignOutButton />
    </main>
  );
}
