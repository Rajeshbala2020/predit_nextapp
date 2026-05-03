import { createClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client with the service role key. Used for trusted
 * operations that must bypass RLS (e.g. fan-out notifications to all users
 * watching a symbol). Never import this module from client components.
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
