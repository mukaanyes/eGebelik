import "server-only";
import { z } from "zod";

// Runtime (not build-time) configuration, so one Docker image runs in every environment.
// Nothing here is exposed to the browser.
const serverEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SITE_URL: z.url(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse({
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    SITE_URL: process.env.SITE_URL,
  });
  return cached;
}
