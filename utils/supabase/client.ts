import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** False on Vercel/local until NEXT_PUBLIC Supabase URL + key are set (rebuild after changing env). */
export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseKey);
}

export const createClient = () => {
  if (!isSupabaseBrowserConfigured()) {
    throw new Error(
      "Missing Supabase browser env: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY), then redeploy.",
    );
  }
  return createBrowserClient(supabaseUrl!, supabaseKey!);
};
