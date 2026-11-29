"use client";

import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, ShieldAlert, Trash2, X } from 'lucide-react';

type Post = {
  id: string; author_id: string; company: string; job_title: string; experience: string;
  preparation_advice: string; do_differently: string; status: string; research_visible: boolean;
  created_at: string; anonymous: boolean; display_name: string | null;
};
type Comment = { id: string; post_id: string; author_id: string; body: string; created_at: string };
type Report = {
  id: string; reporter_id: string; post_id: string | null; comment_id: string | null;
  reason: string; details: string; status: string; created_at: string;
  target: { company?: string; job_title?: string; experience?: string; body?: string } | null;
};
type ModerationData = {
  posts: Post[];
  approvedPosts: Post[];
  comments: Comment[];
  reports: Report[];
  restrictions: { user_id: string; reason: string; expires_at: string | null; created_at: string }[];
  actions: { id: string; moderator_id: string; target_type: string; target_id: string; action: string; note: string; created_at: string }[];
  counts: Record<QueuePage, number>;
};
type QueuePage = 'pending' | 'approved' | 'comments' | 'reports' | 'restrictions' | 'actions';
type QueuePages = Record<QueuePage, number>;
const PAGE_SIZE = 20;

/** Give verified admins a bounded view of content awaiting review and auditable moderation actions. */
export default function CommunityModeration({ accessToken }: { accessToken: string }) {
  const [data, setData] = useState<ModerationData | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [restrictionReasons, setRestrictionReasons] = useState<Record<string, string>>({});
  const [pages, setPages] = useState<QueuePages>({
    pending: 0, approved: 0, comments: 0, reports: 0, restrictions: 0, actions: 0,
  });

  const reload = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams(Object.entries(pages).map(([key, page]) => [key, String(page)]));
      const response = await fetch(`/api/admin/community?${params}`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load community moderation.');
      setData(result as ModerationData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load community moderation.');
    } finally {
      setBusy(false);
    }
  }, [accessToken, pages]);

  useEffect(() => { void reload(); }, [reload]);

  async function moderate(targetType: 'post' | 'comment' | 'report' | 'account', targetId: string, action: string, note = '', expiresAt: string | null = null) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/community', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, action, note, expiresAt }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not apply the moderation action.');
      setNotice('Moderation action saved.');
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not apply the moderation action.');
      setBusy(false);
    }
  }

  function restrict(userId: string) {
    const reason = restrictionReasons[userId]?.trim() || '';
    if (reason.length < 3) {
      setError('Enter a reason of at least three characters before restricting an account.');
      return;
    }
    void moderate('account', userId, 'restrict', reason, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());
  }

  const date = (value: string) => new Date(value).toLocaleString();
  const pagination = (key: QueuePage) => {
    const total = data?.counts[key] || 0;
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (pageCount <= 1) return null;
    return <nav className="community-mod-pagination" aria-label={`${key} queue pages`}>
      <button className="admin-button" type="button" disabled={busy || pages[key] === 0} onClick={() => setPages(previous => ({ ...previous, [key]: previous[key] - 1 }))}>Previous</button>
      <span aria-live="polite">Page {pages[key] + 1} of {pageCount} · {total} items</span>
      <button className="admin-button" type="button" disabled={busy || pages[key] + 1 >= pageCount} onClick={() => setPages(previous => ({ ...previous, [key]: previous[key] + 1 }))}>Next</button>
    </nav>;
  };
  return <section className="admin-card community-moderation" aria-labelledby="community-moderation-heading" aria-busy={busy}>
    <div className="admin-card-heading">
      <div><h2 id="community-moderation-heading">Community moderation</h2><p>Review submissions before publication, resolve reports, and manage account restrictions.</p></div>
      <button className="admin-button" type="button" onClick={() => void reload()} disabled={busy}><RefreshCw size={15} aria-hidden="true"/> Refresh</button>
    </div>
    {error && <p className="admin-alert error" role="alert">{error}</p>}
    {notice && <p className="admin-alert" role="status">{notice}</p>}
    {!data && busy && <p className="admin-loading" role="status">Loading moderation queue…</p>}
    {data && <>
      <section className="community-mod-group" aria-labelledby="community-pending-heading">
        <h3 id="community-pending-heading">Pending interview experiences <span>{data.counts.pending}</span></h3>
        {!data.posts.length && <p className="admin-empty">No experiences are waiting for review.</p>}
        {data.posts.map(post => <article className="community-mod-item" key={post.id}>
          <div className="community-mod-meta"><strong>{post.company} · {post.job_title}</strong><time dateTime={post.created_at}>{date(post.created_at)}</time></div>
          <p className="community-mod-author">Submitter: <code>{post.author_id}</code> · {post.anonymous ? 'Anonymous publicly' : post.display_name || 'Named publicly'}</p>
          <p className="community-mod-copy">{post.experience}</p>
          {post.preparation_advice && <p><strong>Advice:</strong> {post.preparation_advice}</p>}
          {post.do_differently && <p><strong>Would do differently:</strong> {post.do_differently}</p>}
          <div className="community-mod-actions">
            <button className="admin-button community-approve" disabled={busy} onClick={() => void moderate('post', post.id, 'approve')}><Check size={15}/> Approve</button>
            <button className="admin-button" disabled={busy} onClick={() => void moderate('post', post.id, 'reject')}><X size={15}/> Reject</button>
            <button className="admin-button community-remove" disabled={busy} onClick={() => void moderate('post', post.id, 'remove')}><Trash2 size={15}/> Remove</button>
          </div>
          <details className="community-restrict">
            <summary><ShieldAlert size={15}/> Restrict submitter for seven days</summary>
            <label>Reason<input value={restrictionReasons[post.author_id] || ''} maxLength={1000} onChange={event => setRestrictionReasons(previous => ({ ...previous, [post.author_id]: event.target.value }))}/></label>
            <button className="admin-button" disabled={busy} onClick={() => restrict(post.author_id)}>Apply restriction</button>
          </details>
        </article>)}
        {pagination('pending')}
      </section>

      <section className="community-mod-group" aria-labelledby="community-approved-heading">
        <h3 id="community-approved-heading">Published experiences <span>{data.counts.approved}</span></h3>
        {!data.approvedPosts.length && <p className="admin-empty">No approved experiences yet.</p>}
        {data.approvedPosts.map(post => <article className="community-mod-item" key={post.id}>
          <div className="community-mod-meta"><strong>{post.company} · {post.job_title}</strong><time dateTime={post.created_at}>{date(post.created_at)}</time></div>
          <p className="community-mod-copy">{post.experience}</p>
          <p>Company research eligibility: <strong>{post.research_visible ? 'Approved' : 'Not approved'}</strong></p>
          <div className="community-mod-actions">
            {!post.research_visible && <button className="admin-button community-approve" disabled={busy} onClick={() => void moderate('post', post.id, 'research_approve')}>Allow in company research</button>}
            <button className="admin-button community-remove" disabled={busy} onClick={() => void moderate('post', post.id, 'remove')}><Trash2 size={15}/> Remove</button>
          </div>
        </article>)}
        {pagination('approved')}
      </section>

      <section className="community-mod-group" aria-labelledby="community-comments-heading">
        <h3 id="community-comments-heading">Pending comments <span>{data.counts.comments}</span></h3>
        {!data.comments.length && <p className="admin-empty">No comments are waiting for review.</p>}
        {data.comments.map(comment => <article className="community-mod-item" key={comment.id}>
          <div className="community-mod-meta"><strong>Comment on <code>{comment.post_id}</code></strong><time dateTime={comment.created_at}>{date(comment.created_at)}</time></div>
          <p className="community-mod-author">Submitter: <code>{comment.author_id}</code></p>
          <p className="community-mod-copy">{comment.body}</p>
          <div className="community-mod-actions">
            <button className="admin-button community-approve" disabled={busy} onClick={() => void moderate('comment', comment.id, 'approve')}><Check size={15}/> Approve</button>
            <button className="admin-button" disabled={busy} onClick={() => void moderate('comment', comment.id, 'reject')}><X size={15}/> Reject</button>
            <button className="admin-button community-remove" disabled={busy} onClick={() => void moderate('comment', comment.id, 'remove')}><Trash2 size={15}/> Remove</button>
          </div>
          <details className="community-restrict">
            <summary><ShieldAlert size={15}/> Restrict submitter for seven days</summary>
            <label>Reason<input value={restrictionReasons[comment.author_id] || ''} maxLength={1000} onChange={event => setRestrictionReasons(previous => ({ ...previous, [comment.author_id]: event.target.value }))}/></label>
            <button className="admin-button" disabled={busy} onClick={() => restrict(comment.author_id)}>Apply restriction</button>
          </details>
        </article>)}
        {pagination('comments')}
      </section>

      <section className="community-mod-group" aria-labelledby="community-reports-heading">
        <h3 id="community-reports-heading">Open reports <span>{data.counts.reports}</span></h3>
        {!data.reports.length && <p className="admin-empty">No reports need review.</p>}
        {data.reports.map(report => <article className="community-mod-item" key={report.id}>
          <div className="community-mod-meta"><strong>{report.reason.replaceAll('_', ' ')}</strong><time dateTime={report.created_at}>{date(report.created_at)}</time></div>
          <p className="community-mod-copy">{report.target?.experience || report.target?.body || 'Reported content was removed or is unavailable.'}</p>
          {report.details && <p><strong>Reporter details:</strong> {report.details}</p>}
          <div className="community-mod-actions">
            {report.status === 'open' && <button className="admin-button" disabled={busy} onClick={() => void moderate('report', report.id, 'report_review')}>Mark reviewing</button>}
            {(report.post_id || report.comment_id) && <button className="admin-button community-remove" disabled={busy} onClick={() => void moderate(report.post_id ? 'post' : 'comment', report.post_id || report.comment_id!, 'remove')}><Trash2 size={15}/> Remove content</button>}
            <button className="admin-button community-approve" disabled={busy} onClick={() => void moderate('report', report.id, 'report_resolve')}>Resolve</button>
            <button className="admin-button" disabled={busy} onClick={() => void moderate('report', report.id, 'report_dismiss')}>Dismiss</button>
          </div>
        </article>)}
        {pagination('reports')}
      </section>

      <section className="community-mod-group" aria-labelledby="community-restricted-heading">
        <h3 id="community-restricted-heading">Restricted accounts <span>{data.counts.restrictions}</span></h3>
        {!data.restrictions.length && <p className="admin-empty">No accounts are currently restricted.</p>}
        {data.restrictions.map(item => <article className="community-mod-item community-restriction-row" key={item.user_id}>
          <div><code>{item.user_id}</code><p>{item.reason}</p><small>{item.expires_at ? `Until ${date(item.expires_at)}` : 'No expiry'}</small></div>
          <button className="admin-button" disabled={busy} onClick={() => void moderate('account', item.user_id, 'unrestrict')}>Lift restriction</button>
        </article>)}
        {pagination('restrictions')}
      </section>

      <details className="community-mod-history">
        <summary>Recent moderation history ({data.counts.actions})</summary>
        {data.actions.map(action => <p key={action.id}><time dateTime={action.created_at}>{date(action.created_at)}</time> · {action.action.replaceAll('_', ' ')} · {action.target_type} <code>{action.target_id}</code>{action.note ? ` · ${action.note}` : ''}</p>)}
        {pagination('actions')}
      </details>
    </>}
  </section>;
}
