import { setRequestLocale } from "next-intl/server";
import { PatientTabBar } from "@/components/patient-tab-bar";
import type { Locale } from "@/i18n/config";
import { PATIENT_ROLES } from "@/lib/auth/roles";
import { requireAppUser } from "@/lib/auth/session";

// Per-user health area: rendered on every request, never cached (CLAUDE.md §5).
export const instant = false;

// Mobile-first shell for mothers and partners (PROJECT_PLAN.md §8.1).
export default async function PatientLayout({ children, params }: LayoutProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  await requireAppUser(locale, PATIENT_ROLES);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col pb-20">
      {children}
      <PatientTabBar />
    </div>
  );
}
