"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import type { Session } from '@supabase/supabase-js';
import { ArrowLeft, Bookmark, Check, ChevronDown, Heart, MessageCircle, Pencil, RefreshCw, Search, Share2, ShieldAlert, Trash2 } from 'lucide-react';
import { COMMUNITY_CATEGORIES, COMMUNITY_DIFFICULTIES, COMMUNITY_EXPERIENCE_LEVELS, COMMUNITY_FORMATS, COMMUNITY_OUTCOMES, COMMUNITY_STAGES } from '@/lib/community';
import { recordPrepStudioEvent } from '@/lib/analytics-client';
import { supabase } from '@/lib/supabase';
import { supabaseGoogleConfigured } from '@/lib/supabase-config';
import styles from './CommunityHub.module.css';

type Post = {
  id: string;
  category_slug: string;
  category_name: string;
  company: string;
  job_title: string;
  industry: string;
  interview_month: string | null;
  experience_level: string;
  interview_format: string;
  interview_stages: string[];
  difficulty: string;
  technical_topics: string[];
  behavioral_topics: string[];
  coding_topics: string[];
  experience: string;
  preparation_advice: string;
  do_differently: string;
  outcome: string | null;
  anonymous: boolean;
  author_label: string;
  research_visible: boolean;
  created_at: string;
  helpful_count: number;
  comment_count: number;
  status?: string;
};
type Comment = { id: string; post_id: string; parent_id: string | null; body: string; author_label: string; created_at: string };
type Activity = {
  posts: { id: string; company: string; job_title: string; status: string; created_at: string }[];
  comments: { id: string; post_id: string; body: string; status: string; created_at: string }[];
  bookmarks: { post_id: string; created_at: string }[];
  helpfulVotes: { post_id: string }[];
};
type Filters = { q: string; company: string; role: string; category: string; experienceLevel: string; stage: string; difficulty: string; sort: string };
type FormState = {
  categorySlug: string;
  company: string;
  jobTitle: string;
  industry: string;
  interviewMonth: string;
  experienceLevel: string;
  interviewFormat: string;
  interviewStages: string[];
  difficulty: string;
  technicalTopics: string;
  behavioralTopics: string;
  codingTopics: string;
  experience: string;
  preparationAdvice: string;
  doDifferently: string;
  outcome: string;
  anonymous: boolean;
  displayName: string;
  guidelinesAccepted: boolean;
};

const blankForm: FormState = {
  categorySlug: 'software-engineering', company: '', jobTitle: '', industry: '', interviewMonth: '',
  experienceLevel: 'mid', interviewFormat: 'video', interviewStages: [], difficulty: 'moderate',
  technicalTopics: '', behavioralTopics: '', codingTopics: '', experience: '',
  preparationAdvice: '', doDifferently: '', outcome: '', anonymous: true, displayName: '', guidelinesAccepted: false,
};
const emptyActivity: Activity = { posts: [], comments: [], bookmarks: [], helpfulVotes: [] };
const inputClass = styles.input;

/** Browse approved self-reported interview experiences, contribute after sign-in, and manage your own posts. */
export default function CommunityHub({ initialPostId }: { initialPostId?: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filters, setFilters] = useState<Filters>({ q: '', company: '', role: '', category: '', experienceLevel: '', stage: '', difficulty: '', sort: 'recent' });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [activity, setActivity] = useState<Activity>(emptyActivity);
  const [form, setForm] = useState<FormState>(blankForm);
  const [editingId, setEditingId] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [myActivityOpen, setMyActivityOpen] = useState(false);
  const [activityCommentEditId, setActivityCommentEditId] = useState('');
  const [activityCommentDraft, setActivityCommentDraft] = useState('');
  const communityViewTracked = useRef(false);

  const accessToken = session?.access_token || '';
  const bookmarkedIds = useMemo(() => new Set(activity.bookmarks.map(item => item.post_id)), [activity.bookmarks]);
  const helpfulIds = useMemo(() => new Set(activity.helpfulVotes.map(item => item.post_id)), [activity.helpfulVotes]);
  const myCommentIds = useMemo(() => new Set(activity.comments.map(item => item.id)), [activity.comments]);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError('Could not check your sign-in status.');
      setSession(data.session);
      setAuthReady(true);
    }).catch(() => {
      if (active) {
        setError('Could not check your sign-in status.');
        setAuthReady(true);
      }
    });
    const observer = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });
    return () => {
      active = false;
      observer.data.subscription.unsubscribe();
    };
  }, []);

  const loadFeed = useCallback(async () => {
    setBusy(true);
    setError('');
    const params = new URLSearchParams({ page: String(page) });
    Object.entries(appliedFilters).forEach(([key, value]) => { if (value) params.set(key, value); });
    if (initialPostId) params.set('id', initialPostId);
    try {
      const response = await fetch(initialPostId ? `/api/community/posts/${encodeURIComponent(initialPostId)}` : `/api/community/posts?${params}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load interview experiences.');
      if (initialPostId) {
        setPosts(result.post ? [result.post as Post] : []);
        setTotal(result.post ? 1 : 0);
      } else {
        setPosts((result.posts || []) as Post[]);
        setTotal(Number(result.total) || 0);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load interview experiences.');
      setPosts([]);
      setTotal(0);
    } finally {
      setBusy(false);
    }
  }, [appliedFilters, initialPostId, page]);

  useEffect(() => { void loadFeed(); }, [loadFeed]);
  useEffect(() => {
    if (!communityViewTracked.current) {
      communityViewTracked.current = true;
      recordPrepStudioEvent('community_view');
    }
  }, []);

  const loadActivity = useCallback(async () => {
    if (!accessToken) {
      setActivity(emptyActivity);
      return;
    }
    try {
      const response = await fetch('/api/community/me', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load your community activity.');
      setActivity(result as Activity);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load your community activity.');
    }
  }, [accessToken]);
  useEffect(() => { if (authReady) void loadActivity(); }, [authReady, loadActivity]);

  async function signIn() {
    if (!supabase || !supabaseGoogleConfigured()) {
      setError('Google sign-in is not enabled for this site.');
      return;
    }
    setAuthBusy(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=%2Fcommunity` },
    });
    if (signInError) {
      setError('Could not start Google sign-in. Please try again.');
      setAuthBusy(false);
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(previous => ({ ...previous, [key]: value }));
  }

  function splitTopics(value: string) {
    return [...new Set(value.split(',').map(item => item.trim()).filter(Boolean))].slice(0, 12);
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken) return;
    setBusy(true);
    setError('');
    setNotice('');
    const payload = {
      categorySlug: form.categorySlug,
      company: form.company,
      jobTitle: form.jobTitle,
      industry: form.industry,
      interviewMonth: form.interviewMonth,
      experienceLevel: form.experienceLevel,
      interviewFormat: form.interviewFormat,
      interviewStages: form.interviewStages,
      difficulty: form.difficulty,
      technicalTopics: splitTopics(form.technicalTopics),
      behavioralTopics: splitTopics(form.behavioralTopics),
      codingTopics: splitTopics(form.codingTopics),
      experience: form.experience,
      preparationAdvice: form.preparationAdvice,
      doDifferently: form.doDifferently,
      outcome: form.outcome || null,
      anonymous: form.anonymous,
      displayName: form.displayName,
      guidelinesAccepted: form.guidelinesAccepted,
    };
    try {
      const response = await fetch(editingId ? `/api/community/posts/${editingId}` : '/api/community/posts', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not submit your experience.');
      setNotice(editingId ? 'Your edited experience is back in review.' : 'Thanks. Your experience is in review and will appear after approval.');
      if (!editingId) recordPrepStudioEvent('community_posted');
      setForm(blankForm);
      setEditingId('');
      setFormOpen(false);
      await Promise.all([loadFeed(), loadActivity()]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not submit your experience.');
    } finally {
      setBusy(false);
    }
  }

  async function editPost(id: string) {
    if (!accessToken) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/posts/${id}`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load this post for editing.');
      const post = result.post as Post & { display_name?: string };
      setForm({
        ...blankForm,
        categorySlug: post.category_slug,
        company: post.company,
        jobTitle: post.job_title,
        industry: post.industry || '',
        interviewMonth: post.interview_month?.slice(0, 7) || '',
        experienceLevel: post.experience_level,
        interviewFormat: post.interview_format,
        interviewStages: post.interview_stages,
        difficulty: post.difficulty,
        technicalTopics: post.technical_topics.join(', '),
        behavioralTopics: post.behavioral_topics.join(', '),
        codingTopics: post.coding_topics.join(', '),
        experience: post.experience,
        preparationAdvice: post.preparation_advice,
        doDifferently: post.do_differently,
        outcome: post.outcome || '',
        anonymous: post.anonymous,
        displayName: post.display_name || '',
        guidelinesAccepted: true,
      });
      setEditingId(id);
      setFormOpen(true);
      document.getElementById('community-share')?.scrollIntoView({ behavior: 'smooth' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load this post for editing.');
    } finally {
      setBusy(false);
    }
  }

  async function deletePost(id: string) {
    if (!accessToken || !window.confirm('Delete this interview experience and its comments? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/posts/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete this post.');
      setNotice('Your interview experience was deleted.');
      await Promise.all([loadFeed(), loadActivity()]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete this post.');
    } finally {
      setBusy(false);
    }
  }

  async function saveActivityComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !activityCommentEditId) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/comments/${activityCommentEditId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: activityCommentDraft }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not edit this comment.');
      setNotice('Your edited comment is back in review.');
      setActivityCommentEditId('');
      setActivityCommentDraft('');
      await loadActivity();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not edit this comment.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteActivityComment(id: string) {
    if (!accessToken || !window.confirm('Delete your comment?')) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/comments/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete this comment.');
      setNotice('Your comment was deleted.');
      await loadActivity();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete this comment.');
    } finally {
      setBusy(false);
    }
  }

  function updatePostCount(postId: string, count: number) {
    setPosts(current => current.map(post => post.id === postId ? { ...post, helpful_count: count } : post));
  }

  if (initialPostId && posts.length === 0 && !error && busy) return <main className={styles.page}><p role="status">Loading interview experience…</p></main>;
  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href="/" className={styles.brand}><span>p.</span> Prep Studio</Link>
      <nav aria-label="Community navigation">
        <Link href="/">Preparation workspace</Link>
        <a href="#community-feed">Browse experiences</a>
        {!session && authReady && supabaseGoogleConfigured() && <button type="button" onClick={() => void signIn()} disabled={authBusy}>{authBusy ? 'Opening sign-in…' : 'Sign in'}</button>}
        {session && <span className={styles.signedIn}>Signed in</span>}
      </nav>
    </header>

    <section className={styles.hero}>
      <p className={styles.eyebrow}>CANDIDATE COMMUNITY</p>
      <h1>Real experiences. <em>Better prepared.</em></h1>
      <p>Learn from candidates who have been there. Every story is self-reported, reviewed before publication, and never presented as a verified employer question.</p>
      <div className={styles.heroActions}>
        <a href="#community-share" className={styles.primaryButton}>Share your experience</a>
        <a href="#community-feed" className={styles.secondaryButton}>Explore the community</a>
      </div>
      <div className={styles.disclaimer}><ShieldAlert size={16}/> Don’t share confidential questions, private employer information, or personal data.</div>
    </section>

    <section id="community-share" className={styles.shareSection}>
      <div className={styles.sectionHeading}>
        <div><p className={styles.eyebrow}>GIVE BACK</p><h2>{editingId ? 'Edit your experience' : 'Help someone prepare'}</h2><p>Share what the process was like, not confidential or verbatim question content.</p></div>
        {session && <button className={styles.secondaryButton} type="button" onClick={() => { setFormOpen(value => !value); setEditingId(''); setForm(blankForm); }} aria-expanded={formOpen}>{formOpen ? 'Close form' : 'Write an experience'}</button>}
      </div>
      {!session && authReady && <div className={styles.signInPrompt}>
        <p>Sign in with Google to submit, comment, bookmark, or vote. Your public name is optional.</p>
        {supabaseGoogleConfigured() ? <button className={styles.primaryButton} type="button" disabled={authBusy} onClick={() => void signIn()}>{authBusy ? 'Opening sign-in…' : 'Sign in to contribute'}</button> : <p className={styles.inlineError}>Sign-in is not enabled for this site. You can still browse published experiences.</p>}
      </div>}
      {session && formOpen && <form className={styles.postForm} onSubmit={event => void submitPost(event)}>
        <div className={styles.formGrid}>
          <label>Company name<input className={inputClass} required minLength={2} maxLength={120} value={form.company} onChange={event => updateForm('company', event.target.value)}/></label>
          <label>Job title<input className={inputClass} required minLength={2} maxLength={120} value={form.jobTitle} onChange={event => updateForm('jobTitle', event.target.value)}/></label>
          <label>Community category<select className={inputClass} value={form.categorySlug} onChange={event => updateForm('categorySlug', event.target.value)}>{COMMUNITY_CATEGORIES.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
          <label>Industry <span>Optional</span><input className={inputClass} maxLength={80} value={form.industry} onChange={event => updateForm('industry', event.target.value)}/></label>
          <label>Interview month <span>Approximate, optional</span><input className={inputClass} type="month" value={form.interviewMonth} onChange={event => updateForm('interviewMonth', event.target.value)}/></label>
          <label>Experience level<select className={inputClass} value={form.experienceLevel} onChange={event => updateForm('experienceLevel', event.target.value)}>{COMMUNITY_EXPERIENCE_LEVELS.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label>
          <label>Interview format<select className={inputClass} value={form.interviewFormat} onChange={event => updateForm('interviewFormat', event.target.value)}>{COMMUNITY_FORMATS.map(value => <option key={value} value={value}>{value.replaceAll('-', ' ')}</option>)}</select></label>
          <label>Difficulty<select className={inputClass} value={form.difficulty} onChange={event => updateForm('difficulty', event.target.value)}>{COMMUNITY_DIFFICULTIES.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label>
          <label>Outcome <span>Optional</span><select className={inputClass} value={form.outcome} onChange={event => updateForm('outcome', event.target.value)}><option value="">Not shared</option>{COMMUNITY_OUTCOMES.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label>
        </div>
        <fieldset className={styles.stageFieldset}><legend>Interview stages</legend>{COMMUNITY_STAGES.map(stage => <label key={stage}><input type="checkbox" checked={form.interviewStages.includes(stage)} onChange={event => updateForm('interviewStages', event.target.checked ? [...form.interviewStages, stage] : form.interviewStages.filter(item => item !== stage))}/>{stage.replaceAll('-', ' ')}</label>)}</fieldset>
        <label>Technical topics <span>Comma-separated, optional</span><input className={inputClass} maxLength={720} value={form.technicalTopics} onChange={event => updateForm('technicalTopics', event.target.value)} placeholder="e.g. API design, databases"/></label>
        <label>Behavioral topics <span>Comma-separated, optional</span><input className={inputClass} maxLength={720} value={form.behavioralTopics} onChange={event => updateForm('behavioralTopics', event.target.value)} placeholder="e.g. conflict, ownership"/></label>
        <label>Coding topics <span>Comma-separated, optional</span><input className={inputClass} maxLength={720} value={form.codingTopics} onChange={event => updateForm('codingTopics', event.target.value)} placeholder="e.g. arrays, dynamic programming"/></label>
        <label>What was the interview experience like?<span>At least 50 characters. Summarize, don’t quote confidential questions.</span><textarea required minLength={50} maxLength={4000} rows={6} value={form.experience} onChange={event => updateForm('experience', event.target.value)}/></label>
        <label>What helped you prepare? <span>Optional</span><textarea maxLength={3000} rows={3} value={form.preparationAdvice} onChange={event => updateForm('preparationAdvice', event.target.value)}/></label>
        <label>What would you do differently? <span>Optional</span><textarea maxLength={2000} rows={3} value={form.doDifferently} onChange={event => updateForm('doDifferently', event.target.value)}/></label>
        <label className={styles.checkRow}><input type="checkbox" checked={form.anonymous} onChange={event => updateForm('anonymous', event.target.checked)}/> Publish anonymously</label>
        {!form.anonymous && <label>Public display name<input className={inputClass} maxLength={80} value={form.displayName} onChange={event => updateForm('displayName', event.target.value)}/></label>}
        <label className={styles.checkRow}><input type="checkbox" required checked={form.guidelinesAccepted} onChange={event => updateForm('guidelinesAccepted', event.target.checked)}/> I agree to the <Link href="/community/guidelines" target="_blank" rel="noreferrer">community guidelines</Link>, and confirm this submission contains no confidential or personal information.</label>
        <div className={styles.formActions}>
          <button type="submit" className={styles.primaryButton} disabled={busy}>{busy ? 'Submitting…' : editingId ? 'Send edited experience for review' : 'Submit for review'}</button>
          <span>New and edited content is reviewed by a moderator before it appears publicly.</span>
          {editingId && <button type="button" className={styles.textButton} onClick={() => { setEditingId(''); setForm(blankForm); setFormOpen(false); }}>Cancel edit</button>}
        </div>
      </form>}
    </section>

    <section id="community-feed" className={styles.feedSection}>
      <div className={styles.sectionHeading}>
        <div><p className={styles.eyebrow}>CANDIDATE STORIES</p><h2>Explore interview experiences</h2><p>{total ? `${total} approved experience${total === 1 ? '' : 's'}` : 'Browse approved, self-reported experiences.'}</p></div>
        {session && <button type="button" className={styles.textButton} onClick={() => setMyActivityOpen(value => !value)} aria-expanded={myActivityOpen}>My activity ({activity.posts.length + activity.comments.length})</button>}
      </div>
      {myActivityOpen && <section className={styles.activityPanel} aria-label="My community activity">
        <h3>Your posts</h3>
        {!activity.posts.length && <p>You haven’t submitted any interview experiences yet.</p>}
        {activity.posts.map(post => <div className={styles.activityItem} key={post.id}>
          <span><strong>{post.company} · {post.job_title}</strong><small>{post.status} · {new Date(post.created_at).toLocaleDateString()}</small></span>
          <div className={styles.activityActions}>
            <button type="button" onClick={() => void editPost(post.id)} disabled={busy}><Pencil size={14}/> Edit</button>
            <button type="button" onClick={() => void deletePost(post.id)} disabled={busy}><Trash2 size={14}/> Delete</button>
          </div>
        </div>)}
        <h3>Saved experiences</h3>
        {!activity.bookmarks.length && <p>No saved experiences yet.</p>}
        {activity.bookmarks.map(item => <p key={item.post_id}><Link href={`/community/${item.post_id}`}>Open saved interview experience</Link></p>)}
        {activity.comments.length > 0 && <><h3>Your comments</h3>{activity.comments.map(comment => <div className={styles.activityItem} key={comment.id}>
          <span><strong>{comment.status}</strong><small>{comment.body}</small></span>
          {activityCommentEditId === comment.id ? <form className={styles.activityEditForm} onSubmit={event => void saveActivityComment(event)}>
            <textarea required minLength={2} maxLength={1200} value={activityCommentDraft} onChange={event => setActivityCommentDraft(event.target.value)}/>
            <button type="submit" disabled={busy}>Send for review</button>
            <button type="button" onClick={() => setActivityCommentEditId('')}>Cancel</button>
          </form> : <div className={styles.activityActions}>
            <button type="button" disabled={busy} onClick={() => { setActivityCommentEditId(comment.id); setActivityCommentDraft(comment.body); }}><Pencil size={14}/> Edit</button>
            <button type="button" disabled={busy} onClick={() => void deleteActivityComment(comment.id)}><Trash2 size={14}/> Delete</button>
          </div>}
        </div>)}</>}
      </section>}

      <form className={styles.filters} onSubmit={applyFilters}>
        <label className={styles.searchLabel}><Search size={16}/><span className={styles.srOnly}>Search published experiences</span><input value={filters.q} onChange={event => setFilters(value => ({ ...value, q: event.target.value }))} placeholder="Search role, company, topics"/></label>
        <input aria-label="Filter by company" value={filters.company} onChange={event => setFilters(value => ({ ...value, company: event.target.value }))} placeholder="Company"/>
        <input aria-label="Filter by job title" value={filters.role} onChange={event => setFilters(value => ({ ...value, role: event.target.value }))} placeholder="Job title"/>
        <select aria-label="Filter by category" value={filters.category} onChange={event => setFilters(value => ({ ...value, category: event.target.value }))}><option value="">All categories</option>{COMMUNITY_CATEGORIES.map(category => <option value={category.slug} key={category.slug}>{category.name}</option>)}</select>
        <select aria-label="Filter by experience level" value={filters.experienceLevel} onChange={event => setFilters(value => ({ ...value, experienceLevel: event.target.value }))}><option value="">All levels</option>{COMMUNITY_EXPERIENCE_LEVELS.map(level => <option value={level} key={level}>{level}</option>)}</select>
        <select aria-label="Filter by interview stage" value={filters.stage} onChange={event => setFilters(value => ({ ...value, stage: event.target.value }))}><option value="">All stages</option>{COMMUNITY_STAGES.map(stage => <option value={stage} key={stage}>{stage.replaceAll('-', ' ')}</option>)}</select>
        <select aria-label="Filter by difficulty" value={filters.difficulty} onChange={event => setFilters(value => ({ ...value, difficulty: event.target.value }))}><option value="">All difficulties</option>{COMMUNITY_DIFFICULTIES.map(value => <option value={value} key={value}>{value.replaceAll('_', ' ')}</option>)}</select>
        <select aria-label="Sort experiences" value={filters.sort} onChange={event => setFilters(value => ({ ...value, sort: event.target.value }))}><option value="recent">Most recent</option><option value="helpful">Most helpful</option></select>
        <button type="submit" className={styles.secondaryButton}>Apply filters</button>
      </form>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {busy && <p className={styles.loading} role="status">Loading…</p>}
      {!busy && !posts.length && !error && <div className={styles.empty}>
        <MessageCircle size={25}/><h3>No published experiences match yet</h3><p>Try a different search, or be the first candidate to share a reviewed, self-reported experience.</p>
      </div>}
      <div className={styles.postList}>
        {posts.map(post => <CommunityExperience key={post.id} post={post} accessToken={accessToken}
          isHelpful={helpfulIds.has(post.id)} isBookmarked={bookmarkedIds.has(post.id)} myCommentIds={myCommentIds}
          onHelpfulChange={(count, active) => {
            updatePostCount(post.id, count);
            setActivity(current => ({ ...current, helpfulVotes: active
              ? [...current.helpfulVotes.filter(item => item.post_id !== post.id), { post_id: post.id }]
              : current.helpfulVotes.filter(item => item.post_id !== post.id) }));
          }}
          onBookmarkChange={active => setActivity(current => ({ ...current, bookmarks: active
            ? [...current.bookmarks.filter(item => item.post_id !== post.id), { post_id: post.id, created_at: new Date().toISOString() }]
            : current.bookmarks.filter(item => item.post_id !== post.id) }))}
          onError={setError}
          onNotice={setNotice}
          onCommentDeleted={() => void loadActivity()}
          isDetail={!!initialPostId}/>)}
      </div>
      {!initialPostId && total > 20 && <nav className={styles.pagination} aria-label="Community pages">
        <button type="button" disabled={page <= 1 || busy} onClick={() => setPage(current => current - 1)}><ArrowLeft size={15}/> Previous</button>
        <span>Page {page} of {Math.max(1, Math.ceil(total / 20))}</span>
        <button type="button" disabled={page >= Math.ceil(total / 20) || busy} onClick={() => setPage(current => current + 1)}>Next <ChevronDown size={15}/></button>
      </nav>}
    </section>
    <footer className={styles.footer}><Link href="/">Build a personalized preparation plan</Link><span>Experiences are self-reported and are not independently verified.</span><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/community/guidelines">Guidelines</Link></footer>
  </main>;
}

function CommunityExperience({
  post, accessToken, isHelpful, isBookmarked, myCommentIds,   onHelpfulChange, onBookmarkChange, onError, onNotice, onCommentDeleted, isDetail,
}: {
  post: Post;
  accessToken: string;
  isHelpful: boolean;
  isBookmarked: boolean;
  myCommentIds: Set<string>;
  onHelpfulChange: (count: number, active: boolean) => void;
  onBookmarkChange: (active: boolean) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onCommentDeleted: () => void;
  isDetail: boolean;
}) {
  const [helpfulCount, setHelpfulCount] = useState(post.helpful_count);
  const [helpful, setHelpful] = useState(isHelpful);
  const [saved, setSaved] = useState(isBookmarked);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(isDetail);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState('');
  const [anonymousComment, setAnonymousComment] = useState(true);
  const [commentDisplayName, setCommentDisplayName] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment'; id: string } | null>(null);
  const [reportReason, setReportReason] = useState('inaccurate_or_harmful');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => { setHelpfulCount(post.helpful_count); }, [post.helpful_count]);
  useEffect(() => { setHelpful(isHelpful); }, [isHelpful]);
  useEffect(() => { setSaved(isBookmarked); }, [isBookmarked]);

  async function loadComments() {
    setCommentBusy(true);
    try {
      const response = await fetch(`/api/community/posts/${post.id}/comments`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load approved comments.');
      setComments(result.comments || []);
      setCommentsLoaded(true);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Could not load approved comments.');
    } finally {
      setCommentBusy(false);
    }
  }
  useEffect(() => { if (commentsOpen && !commentsLoaded) void loadComments(); }, [commentsLoaded, commentsOpen, post.id]);

  async function interact(type: 'helpful' | 'bookmark', active: boolean) {
    if (!accessToken) {
      onError('Sign in to vote or save an experience.');
      return;
    }
    try {
      const response = await fetch(`/api/community/posts/${post.id}/interactions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save your interaction.');
      if (type === 'helpful') {
        setHelpful(active);
        const count = Number(result.helpfulCount) || 0;
        setHelpfulCount(count);
        onHelpfulChange(count, active);
        if (active) recordPrepStudioEvent('community_helpful');
      } else {
        setSaved(active);
        onBookmarkChange(active);
      }
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Could not save your interaction.');
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken) {
      onError('Sign in to join the discussion.');
      return;
    }
    setCommentBusy(true);
    try {
      const response = await fetch(editingCommentId ? `/api/community/comments/${editingCommentId}` : `/api/community/posts/${post.id}/comments`, {
        method: editingCommentId ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(editingCommentId ? { body: commentDraft } : { body: commentDraft, parentId: replyTo, anonymous: anonymousComment, displayName: commentDisplayName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not submit your comment.');
      if (editingCommentId) setComments(current => current.filter(comment => comment.id !== editingCommentId));
      setCommentDraft('');
      setReplyTo(null);
      setEditingCommentId('');
      setCommentDisplayName('');
      onNotice(editingCommentId ? 'Edited comment submitted for review.' : 'Comment submitted for review. It will appear after approval.');
      onCommentDeleted();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Could not submit your comment.');
    } finally {
      setCommentBusy(false);
    }
  }

  async function deleteComment(id: string) {
    if (!accessToken || !window.confirm('Delete your comment?')) return;
    setCommentBusy(true);
    try {
      const response = await fetch(`/api/community/comments/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete this comment.');
      setComments(current => current.filter(comment => comment.id !== id).map(comment => comment.parent_id === id ? { ...comment, parent_id: null } : comment));
      onNotice('Your comment was deleted.');
      onCommentDeleted();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Could not delete this comment.');
    } finally {
      setCommentBusy(false);
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !reportTarget) {
      onError('Sign in to report community content.');
      return;
    }
    try {
      const response = await fetch('/api/community/reports', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType: reportTarget.type, targetId: reportTarget.id, reason: reportReason, details: reportDetails }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not submit your report.');
      setReportTarget(null);
      setReportDetails('');
      onNotice('Report submitted for moderator review.');
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Could not submit your report.');
    }
  }

  const commentsByParent = new Map<string | null, Comment[]>();
  for (const comment of comments) {
    const siblings = commentsByParent.get(comment.parent_id) || [];
    siblings.push(comment);
    commentsByParent.set(comment.parent_id, siblings);
  }
  const renderComment = (comment: Comment, depth = 0): ReactNode => {
    const replies = commentsByParent.get(comment.id) || [];
    return <article key={comment.id} className={styles.comment} data-depth={depth}>
      <div><strong>{comment.author_label}</strong><time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleDateString()}</time></div>
      <p>{comment.body}</p>
      <div className={styles.commentActions}>
        <button type="button" onClick={() => { setEditingCommentId(''); setReplyTo(comment.id); }}>Reply</button>
        <button type="button" onClick={() => setReportTarget({ type: 'comment', id: comment.id })}>Report</button>
        {myCommentIds.has(comment.id) && <>
          <button type="button" onClick={() => { setReplyTo(null); setEditingCommentId(comment.id); setCommentDraft(comment.body); }}>Edit</button>
          <button type="button" disabled={commentBusy} onClick={() => void deleteComment(comment.id)}>Delete</button>
        </>}
      </div>
      {reportTarget?.type === 'comment' && reportTarget.id === comment.id && <form className={styles.reportForm} onSubmit={event => void submitReport(event)}>
        <label>Report reason<select value={reportReason} onChange={event => setReportReason(event.target.value)}><option value="personal_information">Personal information</option><option value="confidential_content">Confidential content</option><option value="harassment">Harassment</option><option value="spam">Spam</option><option value="inaccurate_or_harmful">Inaccurate or harmful</option><option value="other">Other</option></select></label>
        <label>Details<textarea maxLength={1000} value={reportDetails} onChange={event => setReportDetails(event.target.value)}/></label>
        <button type="submit">Send private report</button><button type="button" onClick={() => setReportTarget(null)}>Cancel</button>
      </form>}
      {!!replies.length && <div className={styles.commentReplies}>{replies.map(reply => renderComment(reply, depth + 1))}</div>}
    </article>
  };
  const topics = [...post.technical_topics, ...post.behavioral_topics, ...post.coding_topics];
  return <article className={styles.postCard}>
    <div className={styles.postTopline}><span className={styles.category}>{post.category_name}</span><span>{post.author_label}</span></div>
    <h3>{post.company} <span>·</span> {post.job_title}</h3>
    <div className={styles.metadata}>
      <span>{post.experience_level} level</span><span>{post.interview_format.replaceAll('-', ' ')}</span><span>{post.difficulty.replaceAll('_', ' ')}</span>
      {post.industry && <span>{post.industry}</span>}
      {post.interview_month && <time dateTime={post.interview_month}>{new Date(`${post.interview_month}T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</time>}
      {post.outcome && post.outcome !== 'prefer_not_to_disclose' && <span>Outcome: {post.outcome}</span>}
    </div>
    {post.interview_stages.length > 0 && <p className={styles.stages}><strong>Stages:</strong> {post.interview_stages.map(stage => stage.replaceAll('-', ' ')).join(' · ')}</p>}
    <p className={styles.experience}>{post.experience}</p>
    {!!topics.length && <div className={styles.topicList} aria-label="Topics">{topics.map((topic, index) => <span key={`${topic}-${index}`}>{topic}</span>)}</div>}
    {post.preparation_advice && <p className={styles.advice}><strong>Preparation advice</strong>{post.preparation_advice}</p>}
    {post.do_differently && <p className={styles.advice}><strong>What they’d do differently</strong>{post.do_differently}</p>}
    <p className={styles.selfReported}>Self-reported candidate experience. This is not a verified employer question or guaranteed representation of the interview process.</p>
    <div className={styles.postActions}>
      <button type="button" aria-pressed={helpful} onClick={() => void interact('helpful', !helpful)}><Heart size={16} fill={helpful ? 'currentColor' : 'none'}/> Helpful <span>{helpfulCount}</span></button>
      <button type="button" aria-pressed={saved} onClick={() => void interact('bookmark', !saved)}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'}/>{saved ? 'Saved' : 'Save'}</button>
      <button type="button" onClick={() => setReportTarget({ type: 'post', id: post.id })}><ShieldAlert size={16}/> Report</button>
      <button type="button" onClick={() => setCommentsOpen(value => !value)} aria-expanded={commentsOpen}><MessageCircle size={16}/> Discuss <span>{post.comment_count}</span></button>
      {!isDetail && <Link href={`/community/${post.id}`}><Share2 size={16}/> Open experience</Link>}
    </div>
    {reportTarget?.type === 'post' && <form className={styles.reportForm} onSubmit={event => void submitReport(event)}>
      <label>Report reason<select value={reportReason} onChange={event => setReportReason(event.target.value)}><option value="personal_information">Personal information</option><option value="confidential_content">Confidential content</option><option value="harassment">Harassment</option><option value="spam">Spam</option><option value="inaccurate_or_harmful">Inaccurate or harmful</option><option value="other">Other</option></select></label>
      <label>Details <span>Optional</span><textarea maxLength={1000} value={reportDetails} onChange={event => setReportDetails(event.target.value)}/></label>
      <button type="submit">Send private report</button><button type="button" onClick={() => setReportTarget(null)}>Cancel</button>
    </form>}
    {commentsOpen && <section className={styles.discussion} aria-label={`Discussion for ${post.company} ${post.job_title}`}>
      <h4>Candidate discussion</h4>
      {!commentsLoaded && commentBusy && <p role="status">Loading approved comments…</p>}
      {commentsLoaded && !comments.length && <p>No approved comments yet. Be thoughtful and keep details confidential.</p>}
      {(commentsByParent.get(null) || []).map(comment => renderComment(comment))}
      {replyTo && <p className={styles.replying}>Replying to a candidate comment <button type="button" onClick={() => setReplyTo(null)}>Cancel reply</button></p>}
      {accessToken ? <form className={styles.commentForm} onSubmit={event => void submitComment(event)}>
        <label className={styles.srOnly} htmlFor={`comment-${post.id}`}>Write a comment</label>
        <textarea id={`comment-${post.id}`} required minLength={2} maxLength={1200} value={commentDraft} onChange={event => setCommentDraft(event.target.value)} placeholder="Share a helpful, respectful reply"/>
        <label><input type="checkbox" checked={anonymousComment} onChange={event => setAnonymousComment(event.target.checked)}/> Comment anonymously</label>
        {!anonymousComment && <label className={styles.srOnly} htmlFor={`comment-name-${post.id}`}>Public display name</label>}
        {!anonymousComment && <input id={`comment-name-${post.id}`} className={styles.commentName} maxLength={80} value={commentDisplayName} onChange={event => setCommentDisplayName(event.target.value)} placeholder="Public display name (optional)"/>}
        <button type="submit" disabled={commentBusy}>{commentBusy ? 'Submitting…' : 'Submit for review'}</button>
      </form> : <p>Sign in to join the discussion. Comments are reviewed before publication.</p>}
    </section>}
    <div className={styles.cardDate}><time dateTime={post.created_at}>Shared {new Date(post.created_at).toLocaleDateString()}</time>{post.research_visible && <span><Check size={13}/> Approved for company-research context</span>}</div>
  </article>;
}
