import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { readPublicSupabaseConfig } from './supabase-config';

const serverAuth = { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false };
const accountUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type AuthorizedUser = { id: string; email: string | null; emailVerifiedForAdmin: boolean };

/** Check the UUID format used by account and workspace IDs without performing an account lookup. */
export function isAccountUuid(value: string) {
  return accountUuid.test(value);
}

/** Apply the optional test-account allowlist. All authenticated accounts pass when no list is configured. */
export function isAllowedPrepStudioTester(userId: string) {
  const configuredIds = process.env.PREP_STUDIO_TEST_USER_IDS?.trim();
  if (!configuredIds) return true;
  return isAccountUuid(userId) && configuredIds.split(',').some(id => id.trim().toLowerCase() === userId.toLowerCase());
}

/** Resolve the server-only Supabase secret, including the legacy service-role key setting. */
function serverSupabaseKey() {
  return (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
}

/** Check whether the deployment declares both the API URL and credentials for privileged operations. */
export function supabaseAdminConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && serverSupabaseKey());
}

/** Create a sessionless client for server operations that have already passed their own authorization. */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = serverSupabaseKey();
  if (!url || !key) throw new Error('Supabase server access is unavailable.');
  return createClient(url, key, { auth: serverAuth });
}

/** Read a JWT-shaped bearer credential from the request. Supabase verifies the credential separately. */
function bearerToken(request: Request) {
  return request.headers.get('authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1];
}

/** Require a confirmed email and a sign-in method that shows ownership before elevating a verified session. */
function verifiedEmailSession(token: string, email: string | null, confirmedAt: unknown) {
  if (!email || typeof confirmedAt !== 'string' || !Number.isFinite(Date.parse(confirmedAt))) return false;
  try {
    // Supabase has already verified this token. Require a sign-in that proves account ownership.
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return typeof claims.email === 'string' && claims.email.toLowerCase() === email.toLowerCase() &&
      Array.isArray(claims.amr) && claims.amr.some((entry: { method?: string } | null) =>
        entry?.method === 'oauth' || entry?.method === 'otp' || entry?.method === 'magiclink' || entry?.method === 'email/signup');
  } catch { return false; }
}

/** Forward the request's credential so Supabase applies the caller's row-level access rules. */
export function createSupabaseUserClient(request: Request) {
  const config = readPublicSupabaseConfig();
  const token = bearerToken(request);
  if (!config || !token) return null;
  return createClient(config.url, config.key, { accessToken: async () => token });
}

/** Verify the current bearer session with Supabase Auth and return a non-anonymous account identity. */
export async function getAuthenticatedUser(request: Request): Promise<AuthorizedUser | null> {
  const config = readPublicSupabaseConfig();
  const token = bearerToken(request);
  if (!config || !token) return null;
  try {
    const response = await fetch(`${config.url.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: config.key, Authorization: `Bearer ${token}` },
      cache: 'no-store', signal: AbortSignal.timeout(9000), redirect: 'error',
    });
    if (!response.ok) return null;
    const user = await response.json() as { id?: unknown; email?: unknown; email_confirmed_at?: unknown; is_anonymous?: unknown };
    if (typeof user.id !== 'string' || !isAccountUuid(user.id) || user.is_anonymous === true) return null;
    const email = typeof user.email === 'string' ? user.email : null;
    return { id: user.id, email, emailVerifiedForAdmin: verifiedEmailSession(token, email, user.email_confirmed_at) };
  } catch { return null; }
}
