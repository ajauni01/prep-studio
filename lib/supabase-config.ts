export function isSupabasePublishableKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true;
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
  try {
    const payload = key.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    return Boolean(payload && JSON.parse(atob(payload)).role === 'anon');
  } catch { return false; }
}

function normalizeApiUrl(value: string) {
  if (!/^https?:\/\//i.test(value) || /\s/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.href !== `${url.origin}/`) return null;
    const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
    return url.protocol === 'https:' || loopback ? url.origin : null;
  } catch { return null; }
}

type SupabaseConfig = { url: string; key: string };

function resolvePublicSupabaseConfig(): { config: SupabaseConfig | null; error?: string } {
  const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const key = publishableKey || anonKey;
  if (!apiUrl && !key) return { config: null };
  if ([publishableKey, anonKey].some(value => value && !isSupabasePublishableKey(value))) {
    return { config: null, error: 'Use a Supabase publishable or legacy anon key for public environment variables.' };
  }
  if (!apiUrl || !key) {
    return { config: null, error: 'Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY together to enable Supabase.' };
  }
  const url = normalizeApiUrl(apiUrl);
  if (!url) {
    return { config: null, error: 'Set NEXT_PUBLIC_SUPABASE_URL to the Supabase API root. Use HTTPS for hosted projects or a loopback HTTP URL for local development.' };
  }
  return { config: { url, key } };
}

export function readPublicSupabaseConfig() {
  return resolvePublicSupabaseConfig().config;
}

export function validatePublicSupabaseConfig() {
  const { error } = resolvePublicSupabaseConfig();
  if (error) throw new Error(error);
}

export function supabasePublicConfigured() {
  return readPublicSupabaseConfig() !== null;
}

export function supabaseGoogleConfigured() {
  return supabasePublicConfigured() && process.env.NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED === 'true';
}
