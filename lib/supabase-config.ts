export function isSupabasePublishableKey(key: string) {
  if (key.startsWith('sb_publishable_')) return true;
  try {
    const payload = key.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    return Boolean(payload && JSON.parse(atob(payload)).role === 'anon');
  } catch { return false; }
}

export function readPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!url || !key || !isSupabasePublishableKey(key)) return null;
  return { url, key };
}

export function supabasePublicConfigured() {
  return readPublicSupabaseConfig() !== null;
}

export function supabaseGoogleConfigured() {
  return supabasePublicConfigured() && process.env.NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED === 'true';
}
