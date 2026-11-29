import { cleanCommunitySearch } from '@/lib/community';
import { createPublicCommunityClient } from '@/lib/community-server';

export const dynamic = 'force-dynamic';

/** Return separately moderated, research-eligible self-reports without passing them to an AI provider. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const company = cleanCommunitySearch(params.get('company'));
  const role = cleanCommunitySearch(params.get('role'));
  if (company.length < 2 || role.length < 2) return Response.json({ error: 'Provide a company and role to search approved community experiences.' }, { status: 400 });
  const db = createPublicCommunityClient();
  if (!db) return Response.json({ error: 'Community research is not configured.' }, { status: 503 });
  const { data, error } = await db.from('community_public_posts')
    .select('id,category_name,company,job_title,interview_month,experience_level,interview_stages,difficulty,experience,preparation_advice,author_label,created_at')
    .eq('research_visible', true)
    .ilike('company', `%${company}%`)
    .ilike('job_title', `%${role}%`)
    .order('created_at', { ascending: false })
    .limit(5);
  if (error) return Response.json({ error: 'Could not load approved community context.' }, { status: 503 });
  return Response.json({ experiences: data || [], classification: 'self-reported, moderator-approved, not independently verified' });
}
