import type { Metadata } from 'next';
import AdminDashboard from './dashboard';
import './style.css';

export const metadata: Metadata = {
  title: 'Admin dashboard',
  robots: { index: false, follow: false },
};

/** Mount the client dashboard on the non-indexed administrator route. */
export default function AdminPage() {
  return <AdminDashboard />;
}
