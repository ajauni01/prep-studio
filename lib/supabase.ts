import { createClient } from "@supabase/supabase-js";
import { readPublicSupabaseConfig } from './supabase-config';

const config = readPublicSupabaseConfig();
export const supabase = config
  ? createClient(config.url, config.key, { auth: { flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } })
  : null;

/** Pin data requests to the session that started them, across browser sign-ins. */
export function createWorkspaceClient(accessToken: string) {
  return config && createClient(config.url, config.key, { accessToken: async () => accessToken });
}
