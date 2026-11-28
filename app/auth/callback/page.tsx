'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { accountHome } from '@/lib/account-roles';

export default function AuthCallback() {
  const [failed, setFailed] = useState(!supabase);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    // The client initializes and exchanges PKCE codes before getSession resolves.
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
      if (!controller.signal.aborted) window.location.replace(accountHome(role));
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  return <main style={{ maxWidth: 560, margin: '5rem auto', padding: '0 1.5rem' }}>
    <h1>{failed ? 'Sign-in link unavailable' : 'Signing you in…'}</h1>
    {failed && <><p>Request a new sign-in link and open it in the browser you used to request it.</p><Link href="/">Return to Prep Studio</Link></>}
  </main>;
}
