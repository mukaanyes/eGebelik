import type { ConsentType, UserRole } from "@/types/database";

/**
 * Version of the KVKK texts in messages/<locale>.json (legal.*).
 * Bump it when the texts change: users are asked to consent again.
 * "v0-draft" texts must be reviewed by legal counsel before production.
 */
export const CONSENT_DOCUMENT_VERSION = "v0-draft";

/** Consents a role must hold before using the app. */
export function requiredConsentsForRole(role: UserRole): readonly ConsentType[] {
  switch (role) {
    case "mother":
    case "partner":
      // Partners will see pregnancy data once linked, so they consent to health data processing too.
      return ["kvkk_notice", "explicit_health"];
    case "obgyn_doctor":
    case "content_expert":
    case "admin":
      return ["kvkk_notice"];
  }
}

export interface ConsentRecord {
  type: ConsentType;
  document_version: string;
  revoked_at: string | null;
}

/** Required consents that are missing, revoked or given for an older text version. */
export function missingConsents(
  role: UserRole,
  records: readonly ConsentRecord[],
  version: string = CONSENT_DOCUMENT_VERSION,
): ConsentType[] {
  const active = new Set(
    records
      .filter((r) => r.revoked_at === null && r.document_version === version)
      .map((r) => r.type),
  );
  return requiredConsentsForRole(role).filter((type) => !active.has(type));
}
