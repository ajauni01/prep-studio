'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import SignInPreview from '@/components/SignInPreview';
import { supabase } from '@/lib/supabase';
import { accountHome } from '@/lib/account-roles';
import styles from './callback.module.css';

/** Finish Google sign-in and route the verified session to its dashboard or the regular workspace. */
export default function AuthCallback() {
  const [failed, setFailed] = useState(!supabase);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    // Supabase exchanges the PKCE code before getSession resolves. Ignore late work after unmount.
    const controller = new AbortController();
    void client.auth.getSession().then(async ({ data, error }) => {
      if (controller.signal.aborted) return;
      if (error || !data.session) {
        setFailed(true);
        return;
      }
      let role: unknown;
      try {
        const response = await fetch('/api/auth/role', {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
          cache: 'no-store', signal: controller.signal,
        });
        if (response.ok) role = (await response.json()).role;
      } catch { /* The workspace remains available if role verification is temporarily down. */ }
      // Replace the callback entry so Back does not repeat the sign-in completion screen.
      const requestedPath = new URLSearchParams(window.location.search).get('next');
      const destination = requestedPath === '/community' ? '/community' : accountHome(role);
      if (!controller.signal.aborted) window.location.replace(destination);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  return (
    <main className={styles.screen}>
      <section className={styles.card} aria-labelledby="callback-title">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">p<span>.</span></span>
          Prep Studio
        </div>
        <h1 id="callback-title">{failed ? 'Sign-in didn’t finish' : 'Sign in to Prep Studio'}</h1>
        {failed ? (
          <>
            <p role="alert">Go back and try signing in with Google again.</p>
            <Link className={styles.return} href="/"><ArrowLeft size={16} aria-hidden="true"/>Back to Prep Studio</Link>
          </>
        ) : (
          <SignInPreview phase="returning"/>
        )}
      </section>
    </main>
  );
}
