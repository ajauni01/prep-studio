import type { Metadata } from 'next';
import CommunityHub from '@/components/CommunityHub';

export const metadata: Metadata = {
  title: 'Interview Experiences Community',
  description: 'Read and share moderated, self-reported interview experiences, preparation advice, and role-specific topics.',
  alternates: { canonical: '/community' },
};

/** Present the public, moderation-first candidate community. */
export default function CommunityPage() {
  return <CommunityHub/>;
}
