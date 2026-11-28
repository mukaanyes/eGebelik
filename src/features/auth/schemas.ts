import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { SIGNUP_ROLES } from "@/lib/auth/roles";

// Error messages are keys under `auth.errors` in messages/<locale>.json.
const email = z.email({ error: "invalidEmail" }).max(254, { error: "invalidEmail" });
const password = z
  .string({ error: "passwordTooShort" })
  .min(8, { error: "passwordTooShort" })
  .max(72, { error: "passwordTooLong" });
const locale = z.string().refine(isLocale, { error: "generic" });

export const signUpSchema = z.object({
  email,
  password,
  fullName: z
    .string()
    .trim()
    .max(120, { error: "fullNameTooLong" })
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  role: z.enum(SIGNUP_ROLES, { error: "invalidRole" }),
  locale,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { error: "passwordRequired" }).max(72),
  locale,
  next: z.string().optional(),
});

export const resetRequestSchema = z.object({ email, locale });

export const updatePasswordSchema = z.object({ password, locale });

const checkbox = z
  .literal("on")
  .optional()
  .transform((v) => v === "on");

export const consentSchema = z.object({
  kvkk_notice: checkbox,
  explicit_health: checkbox,
  marketing: checkbox,
  locale,
});

export type AuthErrorKey =
  | "invalidEmail"
  | "passwordTooShort"
  | "passwordTooLong"
  | "passwordRequired"
  | "fullNameTooLong"
  | "invalidRole"
  | "invalidCredentials"
  | "emailNotConfirmed"
  | "rateLimited"
  | "consentRequired"
  | "generic";

export interface FormState {
  error?: AuthErrorKey;
  done?: boolean;
}

const KNOWN_ERRORS = new Set<string>([
  "invalidEmail",
  "passwordTooShort",
  "passwordTooLong",
  "passwordRequired",
  "fullNameTooLong",
  "invalidRole",
  "generic",
]);

/** First validation issue as a translatable key. */
export function firstErrorKey(error: z.ZodError): AuthErrorKey {
  const message = error.issues[0]?.message ?? "generic";
  return KNOWN_ERRORS.has(message) ? (message as AuthErrorKey) : "generic";
}
