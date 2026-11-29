import 'server-only';
import { isAdminRole, type AccountRole } from './account-roles';
import { createSupabaseUserClient, getAuthenticatedUser, isAccountUuid } from './supabase-server';

export type RoleIdentity = { id: string; email: string | null; role: AccountRole };

/** Normalize the deployment's configured super-admin email, or return null when it is unset. */
export function superAdminEmail() {
  return process.env.PREP_STUDIO_SUPER_ADMIN_EMAIL?.trim().toLowerCase() || null;
}

/** Compare a candidate email with the configured address. Ownership is established separately. */
export function isSuperAdminEmail(email: string | null | undefined) {
  const configured = superAdminEmail();
  return configured !== null && email?.trim().toLowerCase() === configured;
}

/** Read and normalize the configured administrator UUIDs, accepting the legacy setting as a fallback. */
export function bootstrapAdminIds() {
  return (process.env.PREP_STUDIO_ADMIN_USER_IDS || process.env.PREPCANVAS_ADMIN_USER_IDS || '')
    .split(',').map(value => value.trim().toLowerCase()).filter(isAccountUuid);
}

/** Check whether an account is explicitly configured as an administrator by the deployment. */
export function isBootstrapAdmin(userId: string) {
  return bootstrapAdminIds().includes(userId.toLowerCase());
}

/** Use a configured admin role or read the account's delegated role with its own session on every request. */
export async function roleForUser(userId: string, request: Request): Promise<AccountRole> {
  if (!isAccountUuid(userId)) throw new Error('Invalid account identifier.');
  if (isBootstrapAdmin(userId)) return 'admin';
  const db = createSupabaseUserClient(request);
  if (!db) throw new Error('Role verification unavailable.');
  const { data, error } = await db.from('user_roles').select('role').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Role verification unavailable.');
  return data?.role === 'admin' ? 'admin' : 'user';
}

/** Authenticate the caller, then require confirmed email ownership before granting the super-admin role. */
export async function verifiedRole(request: Request): Promise<RoleIdentity | null> {
  const user = await getAuthenticatedUser(request);
  if (!user) return null;
  const { id, email, emailVerifiedForAdmin } = user;
  const role = emailVerifiedForAdmin && isSuperAdminEmail(email) ? 'super_admin' : await roleForUser(id, request);
  return { id, email, role };
}

/** Return a verified admin identity to a protected route, or null when the caller lacks that role. */
export async function requireAdmin(request: Request): Promise<RoleIdentity | null> {
  const identity = await verifiedRole(request);
  return identity && isAdminRole(identity.role) ? identity : null;
}

export const noStore = { 'Cache-Control': 'private, no-store' };
export const uuidValid = isAccountUuid;
