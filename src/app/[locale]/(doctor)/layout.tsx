import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { Locale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { requireAppUser } from "@/lib/auth/session";

const items = [
  { href: "/doctor", key: "patients" },
  { href: "/doctor/calendar", key: "calendar" },
  { href: "/doctor/alerts", key: "alerts" },
  { href: "/doctor/profile", key: "profile" },
] as const;

export const instant = false;

// Dashboard-first shell for obgyn_doctor accounts (PROJECT_PLAN.md §8.2).
export default async function DoctorLayout({ children, params }: LayoutProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  await requireAppUser(locale, ["obgyn_doctor"]);
  const t = await getTranslations({ locale, namespace: "nav.doctor" });

  // Doctor verification (doctor_profiles.verification_status) arrives in Phase 4.
  // Until then every doctor account is unverified and must not reach the portal.
  const isVerified = false;
  if (!isVerified) {
    const p = await getTranslations({ locale, namespace: "doctor.pending" });
    return (
      <main
        data-theme="clinical"
        className="flex flex-1 flex-col items-center justify-center gap-4 bg-background p-6 text-center"
      >
        <h1 className="text-xl font-semibold">{p("title")}</h1>
        <p className="max-w-md text-muted">{p("body")}</p>
        <SignOutButton />
      </main>
    );
  }

  return (
    <div data-theme="clinical" className="flex flex-1 flex-col bg-background md:flex-row">
      <nav
        aria-label={t("label")}
        className="border-b border-border bg-surface md:w-60 md:border-e md:border-b-0"
      >
        <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className="block rounded-md px-3 py-2 text-sm font-medium hover:bg-background"
              >
                {t(item.key)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex-1">{children}</div>
    </div>
  );
}
