import type { Metadata } from 'next';
import AdminDashboard from './dashboard';
import './style.css';

export const metadata: Metadata = {
  title: 'Admin dashboard',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
