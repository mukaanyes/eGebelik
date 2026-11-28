// Hand-written until `npm run db:types` regenerates it from the local database.
// Keep in sync with supabase/migrations; CI regenerates it and type-checks the app against it.
// App code imports the aliases in ./db.ts instead of this file.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type UserRole = "mother" | "partner" | "obgyn_doctor" | "content_expert" | "admin";
type ConsentType = "kvkk_notice" | "explicit_health" | "marketing";

export type Database = {
  public: {
    Tables: {
      locales: {
        Row: { code: string };
        Insert: { code: string };
        Update: { code?: string };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string | null;
          preferred_locale: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: {
          full_name?: string | null;
          preferred_locale?: string;
          timezone?: string;
        };
        Relationships: [];
      };
      consents: {
        Row: {
          id: string;
          user_id: string;
          type: ConsentType;
          document_version: string;
          locale: string;
          granted_at: string;
          revoked_at: string | null;
        };
        Insert: { type: ConsentType; document_version: string; locale: string };
        Update: { revoked_at?: string | null };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      auth_role: { Args: Record<string, never>; Returns: UserRole };
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: { user_role: UserRole; consent_type: ConsentType };
    CompositeTypes: { [_ in never]: never };
  };
};
