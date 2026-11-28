export type AccountRole = 'user' | 'admin' | 'super_admin';

export function isAdminRole(role: unknown): role is 'admin' | 'super_admin' {
  return role === 'admin' || role === 'super_admin';
}

export function accountHome(role: unknown) {
  return isAdminRole(role) ? '/admin' : '/';
}
