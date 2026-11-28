// App-level aliases over the generated Database type (src/types/database.ts).
// Import from here so regenerating database.ts never breaks imports.
import type { Database } from "./database";

type PublicSchema = Database["public"];

export type UserRole = PublicSchema["Enums"]["user_role"];
export type ConsentType = PublicSchema["Enums"]["consent_type"];
export type Profile = PublicSchema["Tables"]["profiles"]["Row"];
export type Consent = PublicSchema["Tables"]["consents"]["Row"];
