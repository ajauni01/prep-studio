import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './guidelines.module.css';

export const metadata: Metadata = {
  title: 'Community Guidelines',
  description: 'Guidelines for sharing safe, respectful, useful interview experiences in Prep Studio.',
  alternates: { canonical: '/community/guidelines' },
};

/** Explain the community's privacy, confidentiality, respect, and moderation requirements. */
export default function CommunityGuidelinesPage() {
  return <main className={styles.page}>
    <Link href="/community">← Back to community</Link>
    <p className={styles.kicker}>PREP STUDIO COMMUNITY</p>
    <h1>Community guidelines</h1>
    <p>Share useful preparation insight while protecting yourself, other candidates, and employers.</p>
    <section><h2>Share summaries, not confidential questions</h2><p>Describe interview stages, broad topics, preparation approaches, and your own experience. Do not copy or reconstruct questions covered by an NDA, assessment instructions, take-home prompts, private code, or any other confidential employer material.</p></section>
    <section><h2>Protect personal information</h2><p>Do not include your email, phone number, home address, account identifiers, or another person’s identifying details. Do not share private company or candidate information. Public names are optional; anonymous posting is the default.</p></section>
    <section><h2>Be respectful and accurate</h2><p>Describe your experience as your experience. Do not present a self-reported account as a verified or guaranteed description of an employer’s process. Avoid harassment, discrimination, spam, misleading claims, or content intended to harm someone.</p></section>
    <section><h2>Moderation and controls</h2><p>New and edited posts and comments are reviewed before publication. You can edit or delete your own posts and comments. Use the private report action to flag concerning content. Moderators may reject or remove content and temporarily restrict accounts that violate these guidelines.</p></section>
    <section><h2>Research use</h2><p>Only published posts that a moderator separately approves for research can appear in company-research context. They remain labeled self-reported, are not treated as verified interview questions, and are not sent to analytics.</p></section>
    <p className={styles.footer}><Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of service</Link></p>
  </main>;
}
