import { redirect } from 'next/navigation';

/** Preserve older account-role links by redirecting to the dashboard that now hosts the user directory. */
export default function AccountRolesPage() {
  redirect('/admin');
}
