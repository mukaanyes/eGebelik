import type { UserRole } from "@/types/database";

/** Roles a person can pick at signup. Others are granted by an administrator. */
export const SIGNUP_ROLES = [
  "mother",
  "partner",
  "obgyn_doctor",
] as const satisfies readonly UserRole[];
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export const PATIENT_ROLES: readonly UserRole[] = ["mother", "partner"];

/** Locale-less path a signed-in user lands on. */
export function homePathForRole(role: UserRole): string {
  switch (role) {
    case "obgyn_doctor":
      return "/doctor";
    case "mother":
    case "partner":
      return "/";
    case "content_expert":
    case "admin":
      // Editor and admin areas do not exist yet.
      return "/";
  }
}
