import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { readPublicSupabaseConfig } from './supabase-config';

/** Create an anonymous client for read-only access to the community's approved-content views. */
export function createPublicCommunityClient() {
  const config = readPublicSupabaseConfig();
  return config ? createClient(config.url, config.key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  }) : null;
}

/** Reject oversized or malformed JSON before a route processes user-submitted content. */
export async function readCommunityJson(request: Request, maximumBytes = 24_000): Promise<Record<string, unknown> | null> {
  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > maximumBytes) return null;
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maximumBytes) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** Verify an active account restriction; expired restrictions are cleared by the same server-only path. */
export async function activeCommunityRestriction(db: ReturnType<typeof import('./supabase-server').createSupabaseAdminClient>, userId: string) {
  const { data, error } = await db.from('community_restrictions').select('reason, expires_at').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Could not check community account status.');
  if (!data) return null;
  if (data.expires_at && Date.parse(data.expires_at) <= Date.now()) {
    const { error: deleteError } = await db.from('community_restrictions').delete().eq('user_id', userId);
    if (deleteError) throw new Error('Could not clear an expired community restriction.');
    return null;
  }
  return data.reason;
}
