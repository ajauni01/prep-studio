import 'server-only';
import { isAdminRole, type AccountRole } from './account-roles';
import { createSupabaseUserClient, getAuthenticatedUser, isAccountUuid } from './supabase-server';

export type RoleIdentity = { id: string; email: string | null; role: AccountRole };

export function superAdminEmail() {
  return process.env.PREP_STUDIO_SUPER_ADMIN_EMAIL?.trim().toLowerCase() || null;
}

export function isSuperAdminEmail(email: string | null | undefined) {
  const configured = superAdminEmail();
  return configured !== null && email?.trim().toLowerCase() === configured;
}

export function bootstrapAdminIds() {
  return (process.env.PREP_STUDIO_ADMIN_USER_IDS || process.env.PREPCANVAS_ADMIN_USER_IDS || '')
    .split(',').map(value => value.trim().toLowerCase()).filter(isAccountUuid);
}

export function isBootstrapAdmin(userId: string) {
  return bootstrapAdminIds().includes(userId.toLowerCase());
}

/** Read delegated roles for each authorized request so changes take effect immediately. */
export async function roleForUser(userId: string, request: Request): Promise<AccountRole> {
  if (!isAccountUuid(userId)) throw new Error('Invalid account identifier.');
  if (isBootstrapAdmin(userId)) return 'admin';
  const db = createSupabaseUserClient(request);
  if (!db) throw new Error('Role verification unavailable.');
  const { data, error } = await db.from('user_roles').select('role').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Role verification unavailable.');
  return data?.role === 'admin' ? 'admin' : 'user';
}

export async function verifiedRole(request: Request): Promise<RoleIdentity | null> {
  const user = await getAuthenticatedUser(request);
  if (!user) return null;
  const { id, email, emailVerifiedForAdmin } = user;
  const role = emailVerifiedForAdmin && isSuperAdminEmail(email) ? 'super_admin' : await roleForUser(id, request);
  return { id, email, role };
}

export async function requireAdmin(request: Request): Promise<RoleIdentity | null> {
  const identity = await verifiedRole(request);
  return identity && isAdminRole(identity.role) ? identity : null;
}

export const noStore = { 'Cache-Control': 'private, no-store' };
export const uuidValid = isAccountUuid;
