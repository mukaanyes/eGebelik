import { locales } from "@/i18n/config";

/** Locale-less paths reachable without a session. */
export const PUBLIC_PATHS = ["/login", "/signup", "/check-email", "/reset-password"] as const;

/** Strips a leading locale segment: "/tr/login" → "/login", "/en" → "/". */
export function stripLocale(pathname: string): string {
  const [, first, ...rest] = pathname.split("/");
  if (first && (locales as readonly string[]).includes(first)) {
    return `/${rest.join("/")}`.replace(/\/$/, "") || "/";
  }
  return pathname;
}

export function isPublicPath(pathname: string): boolean {
  const path = stripLocale(pathname);
  return PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Only allow same-site, locale-less relative redirects (prevents open redirects). */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || value.includes("://")) return null;
  return stripLocale(value);
}
