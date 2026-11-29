export type AccountRole = 'user' | 'admin' | 'super_admin';

/** Narrow an untrusted role value to one of the two roles allowed into the admin area. */
export function isAdminRole(role: unknown): role is 'admin' | 'super_admin' {
  return role === 'admin' || role === 'super_admin';
}

/** Send verified administrators to their dashboard after sign-in and everyone else to the workspace. */
export function accountHome(role: unknown) {
  return isAdminRole(role) ? '/admin' : '/';
}
