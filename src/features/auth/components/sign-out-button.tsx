import { useLocale, useTranslations } from "next-intl";
import { signOut } from "../actions";

export function SignOutButton() {
  const t = useTranslations("auth");
  const locale = useLocale();
  return (
    <form action={signOut}>
      <input type="hidden" name="locale" value={locale} />
      <button type="submit" className="text-sm font-medium text-muted underline">
        {t("signOut")}
      </button>
    </form>
  );
}
