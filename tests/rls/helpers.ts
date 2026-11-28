import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// Runs against a local Supabase (`npm run db:start`). Values come from `supabase status -o env`.
const url = process.env.SUPABASE_URL ?? process.env.API_URL;
const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  throw new Error(
    "RLS tests need a local Supabase: run `npm run db:start`, then export SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.",
  );
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Bypasses RLS. Only for creating fixtures, never for the assertions themselves. */
export const admin = createClient<Database>(url, serviceKey, noSession);

export const anon = () => createClient<Database>(url, anonKey, noSession);

export interface TestUser {
  id: string;
  client: SupabaseClient<Database>;
}

const PASSWORD = "rls-test-password";

/** Creates a confirmed user through the real signup trigger and returns a signed-in client. */
export async function createUser(
  role: "mother" | "partner" | "obgyn_doctor",
  meta: Record<string, string> = {},
): Promise<TestUser> {
  const email = `${role}-${crypto.randomUUID()}@rls.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role, ...meta },
  });
  if (error || !data.user) throw error ?? new Error("createUser failed");

  const client = anon();
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}
