import type { Metadata } from 'next';
import CommunityHub from '@/components/CommunityHub';
import { createPublicCommunityClient } from '@/lib/community-server';

type Props = { params: Promise<{ id: string }> };

/** Index only community experiences that are already approved for public visibility. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const indexableSite = !!site && /^https:\/\/[^\s]+$/.test(site) && !site.includes('your-project');
  const db = createPublicCommunityClient();
  if (!db || !indexableSite) return { title: 'Interview experience', robots: { index: false, follow: false } };
  const { data, error } = await db.from('community_public_posts')
    .select('company,job_title,experience').eq('id', id).maybeSingle();
  if (error) throw new Error('Could not load approved interview experience metadata.');
  if (!data) return { title: 'Interview experience', robots: { index: false, follow: false } };
  const description = String(data.experience).replace(/\s+/g, ' ').slice(0, 155);
  return {
    title: `Interview experience at ${data.company} — ${data.job_title}`,
    description,
    alternates: { canonical: `/community/${id}` },
    robots: { index: true, follow: true },
  };
}

/** Render the same accessible community experience view for a shareable post URL. */
export default async function CommunityExperiencePage({ params }: Props) {
  const { id } = await params;
  return <CommunityHub initialPostId={id}/>;
}
