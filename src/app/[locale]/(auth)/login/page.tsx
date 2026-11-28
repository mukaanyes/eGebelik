import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Suspense, use } from "react";
import { AuthShell } from "@/components/auth-shell";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import type { Locale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { safeNextPath } from "@/lib/auth/paths";

export default function LoginPage({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations("auth");

  return (
    <AuthShell title={t("login.title")} intro={t("login.intro")}>
      <Suspense fallback={<SignInForm />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-col gap-2 text-sm">
        <Link href="/reset-password" className="underline">
          {t("login.forgotPassword")}
        </Link>
        <p>
          {t("login.noAccount")}{" "}
          <Link href="/signup" className="font-medium underline">
            {t("login.signupLink")}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

function LoginFormWithParams({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = useTranslations("auth.errors");
  const query = use(searchParams);
  const next = safeNextPath(query.next) ?? undefined;
  return (
    <>
      {query.error === "linkInvalid" ? (
        <p role="alert" className="rounded-lg bg-primary/15 px-3 py-2 text-sm">
          {t("linkInvalid")}
        </p>
      ) : null}
      <SignInForm next={next} />
    </>
  );
}
