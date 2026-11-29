/** Accept the public key formats used by Supabase clients, including legacy tokens with the anon role. */
export function isSupabasePublishableKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true;
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
  try {
    const payload = key.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    return Boolean(payload && JSON.parse(atob(payload)).role === 'anon');
  } catch { return false; }
}

/** Accept only a project API origin, with plain HTTP restricted to loopback development. */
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

/** Resolve the browser-safe credentials and distinguish an unused integration from an invalid setup. */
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

/** Return usable public Supabase settings, or null when this integration cannot be used. */
export function readPublicSupabaseConfig() {
  return resolvePublicSupabaseConfig().config;
}

/** Stop application configuration early if supplied Supabase settings are incomplete or invalid. */
export function validatePublicSupabaseConfig() {
  const { error } = resolvePublicSupabaseConfig();
  if (error) throw new Error(error);
}

/** Report whether client features can use the configured public Supabase credentials. */
export function supabasePublicConfigured() {
  return readPublicSupabaseConfig() !== null;
}

/** Enable the Google sign-in action only when Supabase is usable and the deployment opts in. */
export function supabaseGoogleConfigured() {
  return supabasePublicConfigured() && process.env.NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED === 'true';
}
