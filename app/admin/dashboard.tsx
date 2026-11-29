'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import Link from 'next/link';
import {
  Activity, ArrowLeft, ChevronLeft, ChevronRight, Layers3, RefreshCw,
  Search, ShieldCheck, UserRound, UserRoundPlus, Users, X,
} from 'lucide-react';
import AccountDetails from '@/components/AccountDetails';
import CommunityModeration from '@/components/CommunityModeration';
import ProfileMenu from '@/components/ProfileMenu';
import { supabase } from '@/lib/supabase';
import type { AccountRole } from '@/lib/account-roles';

type Account = {
  id: string;
  email: string | null;
  role: AccountRole;
  protected: boolean;
  createdAt: string;
  lastSignInAt: string | null;
};

type ActivityDay = { day: string; signups: number; lastSignIns: number };
type DashboardData = {
  viewer: { id: string; role: 'admin' | 'super_admin' };
  metrics: { users: number; signedIn7d: number; new30d: number; admins: number };
  recentSignIns: { id: string; email: string | null; lastSignInAt: string }[];
  activity: ActivityDay[];
  users: Account[];
  page: number;
  hasMore: boolean;
};

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const chartDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat();
const roleNames: Record<AccountRole, string> = { user: 'User', admin: 'Admin', super_admin: 'Super admin' };

/** Render dashboard navigation with a role badge and profile menu once they are available. */
function AdminHeader({ role, profile }: { role?: 'admin' | 'super_admin'; profile?: ReactNode }) {
  return <header className="admin-header">
    <div className={profile ? 'admin-nav admin-nav-with-profile' : 'admin-nav'}>
      <Link className="admin-brand" href="/"><span><Layers3 size={19} /></span> Prep Studio</Link>
      <div className="admin-nav-actions">
        {role && <span className={`admin-role ${role}`}><ShieldCheck size={13} /> {roleNames[role]}</span>}
        <Link className="admin-back" href="/"><ArrowLeft size={16} /> Prep workspace</Link>
      </div>
      {profile && <div className="admin-nav-profile">{profile}</div>}
    </div>
  </header>;
}

/** Announce the current session or access state while the protected dashboard is unavailable. */
function AccessNotice({ title, message }: { title: string; message: string }) {
  return <div className="admin-notice" role="status">
    <span className="admin-notice-icon"><ShieldCheck size={25} /></span>
    <h1>{title}</h1><p>{message}</p>
  </div>;
}

/** Plot daily signups and latest sign-ins on a shared UTC scale with accessible text for each day. */
function ActivityChart({ days }: { days: ActivityDay[] }) {
  const peak = Math.max(...days.flatMap(day => [day.signups, day.lastSignIns]), 1);
  const step = Math.ceil(peak / 4);
  const scale = step * 4;
  return <figure className="admin-card admin-activity" aria-labelledby="admin-activity-heading">
    <div className="admin-card-heading">
      <div><h2 id="admin-activity-heading">Account activity</h2><p>Daily totals over the last 14 days · UTC</p></div>
    </div>
    <div className="admin-chart-key"><span><i /> New accounts</span><span><i /> Latest sign-ins</span></div>
    <div className="admin-chart">
      <div className="admin-chart-scale" aria-hidden="true">{[4, 3, 2, 1, 0].map(value => <span key={value}>{number.format(value * step)}</span>)}</div>
      <ol className="admin-chart-days">
        {days.map(({ day, signups, lastSignIns }, index) => {
          // Keep every date in the accessible descriptions while spacing out the visible labels.
          const label = chartDate.format(new Date(`${day}T00:00:00Z`));
          const description = `${label}, ${signups} new accounts, ${lastSignIns} latest sign-ins`;
          return <li key={day} className="admin-chart-day">
            <span className="admin-sr-only">{description}</span>
            <div className="admin-chart-bars" title={description} aria-hidden="true">
              <i style={{ height: `${100 * signups / scale}%` }} />
              <i style={{ height: `${100 * lastSignIns / scale}%` }} />
            </div>
            <span className="admin-chart-date" aria-hidden="true">{index === 0 || index === 6 || index === days.length - 1 ? label : ''}</span>
          </li>;
        })}
      </ol>
    </div>
    <figcaption>Each account is counted on the day it most recently signed in.</figcaption>
  </figure>;
}

/** Present the summary statistics, activity chart, and latest sign-ins returned by the admin API. */
function DashboardOverview({ metrics, activity, recentSignIns }: DashboardData) {
  const stats = [
    { label: 'Registered users', value: metrics.users, icon: Users, tone: 'blue' },
    { label: 'Signed in · 7 days', value: metrics.signedIn7d, icon: Activity, tone: 'teal' },
    { label: 'New accounts · 30 days', value: metrics.new30d, icon: UserRoundPlus, tone: 'violet' },
    { label: 'Administrators', value: metrics.admins, icon: ShieldCheck, tone: 'amber' },
  ];
  return <>
    <dl className="admin-metrics" aria-label="Account metrics">
      {stats.map(({ label, value, icon: Icon, tone }) => <div className="admin-card admin-metric" key={label}>
        <span className={`admin-metric-icon ${tone}`}><Icon size={19} aria-hidden="true" /></span>
        <dt>{label}</dt><dd>{number.format(value)}</dd>
      </div>)}
    </dl>
    <div className="admin-overview">
      <ActivityChart days={activity} />
      <section className="admin-card admin-recent" aria-labelledby="admin-recent-heading">
        <div className="admin-card-heading"><div><h2 id="admin-recent-heading">Recent sign-ins</h2><p>Latest activity by account</p></div></div>
        {recentSignIns.length ? <ul>{recentSignIns.map(account => <li key={account.id}>
          <span className="admin-account-icon"><UserRound size={17} /></span>
          <div><strong>{account.email || 'Account without email'}</strong><time dateTime={account.lastSignInAt}>{dateTime.format(new Date(account.lastSignInAt))}</time></div>
        </li>)}</ul> : <p className="admin-empty">No sign-ins recorded yet.</p>}
      </section>
    </div>
  </>;
}

/**
 * Load account activity and the matching page of users for a signed-in viewer.
 * The server response controls whether privileged data and role actions are available.
 */
function SignedInDashboard({ session }: { session: Session }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [page, setPage] = useState(1);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(true);
  const [denied, setDenied] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const token = session.access_token;
  /** Open the native modal when its element mounts so the browser handles focus and Escape. */
  const openAccountDialog = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    // Cancel older requests when search, pagination, refresh, or the session changes.
    const controller = new AbortController();
    setPending(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), pageSize: '25', q: query });
    void (async () => {
      try {
        const response = await fetch(`/api/admin/users?${params}`, {
          headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal,
        });
        const result = await response.json();
        if (controller.signal.aborted) return;
        // Show access denial separately from a temporary dashboard loading error.
        setDenied(response.status === 403 || response.status === 401);
        if (!response.ok) throw new Error(result.error || 'Unable to load the dashboard.');
        setData(result);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setData(null);
        setError(cause instanceof Error ? cause.message : 'Unable to load the dashboard.');
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    })();
    return () => controller.abort();
  }, [page, query, refresh, token]);

  /** Fetch the current page again without resetting the committed search. */
  const reload = () => setRefresh(value => value + 1);
  /** Apply the search only on submission and start the filtered results at page one. */
  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setQuery(input.trim());
  };

  /** Confirm and submit an eligible role change, then refresh the server-verified directory. */
  async function changeRole(account: Account) {
    if (data?.viewer.role !== 'super_admin' || account.protected || account.id === data.viewer.id || changing || pending) return;
    const role = account.role === 'admin' ? 'user' : 'admin';
    const label = account.email || account.id;
    if (!window.confirm(`${role === 'admin' ? 'Grant admin access to' : 'Remove admin access from'} ${label}?`)) return;
    setChanging(account.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(account.id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ role }),
      });
      const result = await response.json();
      // A permission failure may mean this viewer's earlier role data is stale.
      if (response.status === 403) reload();
      if (!response.ok) throw new Error(result.error || 'Role update failed.');
      setNotice(`${label} is now ${role === 'admin' ? 'an admin' : 'a user'}.`);
      reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update the account role.');
    } finally { setChanging(null); }
  }

  /** End the admin session and return home, or leave the menu available for a retry. */
  async function signOut() {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      window.location.replace('/');
    } catch {
      setSignOutError('Unable to sign out. Please try again.');
      setSigningOut(false);
    }
  }

  return <>
    <AdminHeader role={data?.viewer.role} profile={
      <ProfileMenu darkHeader user={session.user} onAccount={() => setAccountOpen(true)}
        onSignOut={() => void signOut()} signingOut={signingOut} />
    } />
    {accountOpen && <dialog ref={openAccountDialog} className="admin-account-dialog" aria-labelledby="admin-account-heading"
      onClose={() => setAccountOpen(false)} onClick={event => {
        // Close on backdrop clicks while leaving interactions inside the dialog untouched.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
      <div className="admin-account-content">
        <h2 id="admin-account-heading">Your account</h2>
        <button className="admin-account-close" type="button" aria-label="Close account" onClick={event => event.currentTarget.closest('dialog')?.close()}>
          <X size={19} aria-hidden="true"/>
        </button>
        <AccountDetails user={session.user} />
      </div>
    </dialog>}
    <main className="admin-main">
      {signOutError && <p className="admin-alert error" role="alert">{signOutError}</p>}
      {denied ? <AccessNotice title="Administrator access required" message="This account does not have access to the admin dashboard." /> : <>
        <div className="admin-title-row">
          <div><h1>Admin dashboard</h1><p>Account activity and access management</p></div>
          <button className="admin-button" type="button" onClick={reload} disabled={pending || !!changing}><RefreshCw size={16} /> Refresh</button>
        </div>
        {error && <p className="admin-alert error" role="alert">{error}</p>}
        {!data && pending && <p className="admin-loading" role="status">Loading dashboard…</p>}
        {data && <>
          <DashboardOverview {...data} />
          <section className="admin-card admin-directory" aria-labelledby="admin-directory-heading" aria-busy={pending}>
            <div className="admin-card-heading admin-directory-heading">
              <div><h2 id="admin-directory-heading">Users</h2><p>{data.viewer.role === 'super_admin' ? 'Find accounts to grant or revoke admin access.' : 'Browse registered accounts and their roles.'}</p></div>
              <form className="admin-search" onSubmit={search}>
                <label><Search size={16} aria-hidden="true" /><span className="admin-sr-only">Search by email or account ID</span><input value={input} onChange={event => setInput(event.target.value)} maxLength={254} placeholder="Search email or account ID" /></label>
                <button className="admin-button" type="submit">Search</button>
              </form>
            </div>
            {notice && <p className="admin-alert" role="status">{notice}</p>}
            <div className="admin-table-scroll" role="region" aria-label="User directory" tabIndex={0}>
              <table role="table">
                <thead role="rowgroup"><tr role="row"><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Joined</th><th scope="col">Last sign-in</th>{data.viewer.role === 'super_admin' && <th scope="col">Access</th>}</tr></thead>
                <tbody role="rowgroup">{data.users.map(account => <tr key={account.id} role="row">
                  <th scope="row" role="rowheader"><strong>{account.email || 'Account without email'}</strong><small>{account.id}</small></th>
                  <td role="cell" data-label="Role"><span className={`admin-role ${account.role}`}>{roleNames[account.role]}</span></td>
                  <td role="cell" data-label="Joined"><time dateTime={account.createdAt}>{date.format(new Date(account.createdAt))}</time></td>
                  <td role="cell" data-label="Last sign-in">{account.lastSignInAt ? <time dateTime={account.lastSignInAt}>{dateTime.format(new Date(account.lastSignInAt))}</time> : 'Never'}</td>
                  {data.viewer.role === 'super_admin' && <td role="cell" data-label="Access">{account.protected || account.id === data.viewer.id ? <span className="admin-protected">Protected</span> :
                    <button className="admin-button admin-change" type="button" onClick={() => void changeRole(account)} disabled={pending || !!changing}
                      aria-label={`${account.role === 'admin' ? 'Revoke admin from' : 'Make admin'} ${account.email || account.id}`}>
                      {changing === account.id ? 'Saving…' : account.role === 'admin' ? 'Revoke admin' : 'Make admin'}
                    </button>}</td>}
                </tr>)}</tbody>
              </table>
            </div>
            {!data.users.length && <p className="admin-empty">{query ? 'No accounts match your search.' : 'No accounts on this page.'}</p>}
            <nav className="admin-pagination" aria-label="User pages">
              <button className="admin-button" type="button" disabled={pending || !!changing || page === 1} onClick={() => setPage(value => value - 1)}><ChevronLeft size={16} /> Previous</button>
              <span>Page {data.page}</span>
              <button className="admin-button" type="button" disabled={pending || !!changing || !data.hasMore} onClick={() => setPage(value => value + 1)}>Next <ChevronRight size={16} /></button>
            </nav>
          </section>
          <CommunityModeration accessToken={session.access_token}/>
        </>}
      </>}
    </main>
  </>;
}

/** Observe the auth session and mount a separate dashboard instance for each signed-in account. */
export default function AdminDashboard() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    // Supabase reports the initial session as well as later sign-ins, refreshes, and sign-outs.
    const subscription = supabase?.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => subscription?.data.subscription.unsubscribe();
  }, []);

  return <div className="admin-shell">
    {session ? <SignedInDashboard key={session.user.id} session={session} /> : <>
      <AdminHeader />
      <main className="admin-main">
        {session === undefined ? <AccessNotice title="Checking administrator access" message="Verifying your Supabase session…" /> :
          <AccessNotice title="Administrator access required" message="Sign in from the Prep Studio workspace to continue." />}
      </main>
    </>}
  </div>;
}
