"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Copy } from "lucide-react";
import { getReferralLink } from "@/lib/referrals";
import { ProfileAvatar, profileIdentity } from "./ProfileMenu";
import styles from "./AccountDetails.module.css";

type Account = Pick<User, "id" | "email" | "user_metadata">;

/** Shows the signed-in user’s identity and generates a share link for that account. */
export default function AccountDetails({ user }: { user: Account }) {
  const identity = profileIdentity(user);
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [referral, setReferral] = useState<{ owner: string; url: string | null } | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const link = referral?.owner === user.id ? referral.url : undefined;

  // Ignore results from a previous account or a closed dialog while the link is being generated.
  useEffect(() => {
    let active = true;
    getReferralLink(user.id, window.location.origin).then(
      url => { if (active) setReferral({ owner: user.id, url }); },
      () => { if (active) setReferral({ owner: user.id, url: null }); }
    );
    return () => { active = false; };
  }, [user.id]);

  /** Copy the generated URL. When clipboard access fails, select the field for manual copying. */
  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopyStatus("Referral link copied.");
    } catch {
      input.current?.focus();
      input.current?.select();
      setCopyStatus("The link is selected. Use your device’s copy command.");
    }
  }

  return <div className={styles.details}>
    <div className={styles.identity}>
      <ProfileAvatar identity={identity} className={styles.avatar}/>
      <div>
        <strong>{identity.name}</strong>
        {identity.email && <p>{identity.email}</p>}
      </div>
    </div>
    <div className={styles.referral}>
      <label htmlFor={inputId}>Referral link</label>
      <p>Share this link to invite someone to Prep Studio.</p>
      <div className={styles.field}>
        <input id={inputId} ref={input} readOnly value={link ?? ""} onFocus={event => event.currentTarget.select()}
          placeholder={link === null ? "Link unavailable" : link === undefined ? "Preparing your link…" : undefined}/>
        <button type="button" className={styles.copy} disabled={!link} onClick={() => void copyLink()}>
          <Copy size={16} aria-hidden="true"/> Copy link
        </button>
      </div>
      <p className={styles.status} role="status">{link === null ? "Your referral link is unavailable in this browser." : copyStatus}</p>
    </div>
  </div>;
}
