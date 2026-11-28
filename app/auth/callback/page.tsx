'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function AuthCallback() {
  const [failed, setFailed] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    // The client initializes and exchanges PKCE codes before getSession resolves.
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (!error && data.session) window.location.replace('/');
      else setFailed(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  return <main style={{ maxWidth: 560, margin: '5rem auto', padding: '0 1.5rem' }}>
    <h1>{failed ? 'Sign-in link unavailable' : 'Signing you in…'}</h1>
    {failed && <><p>Request a new sign-in link and open it in the browser you used to request it.</p><Link href="/">Return to Prep Studio</Link></>}
  </main>;
}
