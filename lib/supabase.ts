import { createClient } from "@supabase/supabase-js";
import { readPublicSupabaseConfig } from './supabase-config';

const config = readPublicSupabaseConfig();
export const supabase = config
  ? createClient(config.url, config.key, { auth: { flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } })
  : null;

/** Pin workspace requests to the initiating session so an account change cannot switch their credentials. */
export function createWorkspaceClient(accessToken: string) {
  return config && createClient(config.url, config.key, { accessToken: async () => accessToken });
}
