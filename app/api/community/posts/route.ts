import { COMMUNITY_DIFFICULTIES, COMMUNITY_EXPERIENCE_LEVELS, COMMUNITY_STAGES, validateCommunityPost, cleanCommunitySearch } from '@/lib/community';
import { activeCommunityRestriction, createPublicCommunityClient, readCommunityJson } from '@/lib/community-server';
import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const postFields = 'id,category_slug,category_name,company,job_title,industry,interview_month,experience_level,interview_format,interview_stages,difficulty,technical_topics,behavioral_topics,coding_topics,experience,preparation_advice,do_differently,outcome,anonymous,author_label,research_visible,created_at,updated_at,helpful_count,comment_count';
const validCategories = ['software-engineering', 'data-and-analytics', 'product-and-design', 'security-and-it', 'cloud-and-devops', 'gis-and-geospatial', 'business-and-operations', 'health-and-science', 'other'];

/** Search approved community experiences using bounded filters and only the publication-safe view. */
export async function GET(request: Request) {
  const db = createPublicCommunityClient();
  if (!db) return Response.json({ error: 'Community browsing requires a configured Supabase project.' }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.get('page') || '1', 10) || 1));
  const pageSize = 20;
  const queryText = cleanCommunitySearch(params.get('q'));
  const company = cleanCommunitySearch(params.get('company'));
  const role = cleanCommunitySearch(params.get('role'));
  const category = params.get('category');
  const level = params.get('experienceLevel');
  const stage = params.get('stage');
  const difficulty = params.get('difficulty');
  const sort = params.get('sort') === 'helpful' ? 'helpful' : 'recent';
  let query = db.from('community_public_posts').select(postFields, { count: 'exact' });

  if (queryText) query = query.textSearch('search_vector', queryText, { type: 'websearch', config: 'simple' });
  if (company) query = query.ilike('company', `%${company}%`);
  if (role) query = query.ilike('job_title', `%${role}%`);
  if (validCategories.includes(category || '')) query = query.eq('category_slug', category!);
  if (COMMUNITY_EXPERIENCE_LEVELS.includes(level as typeof COMMUNITY_EXPERIENCE_LEVELS[number])) query = query.eq('experience_level', level!);
  if (COMMUNITY_STAGES.includes(stage as typeof COMMUNITY_STAGES[number])) query = query.contains('interview_stages', [stage]);
  if (COMMUNITY_DIFFICULTIES.includes(difficulty as typeof COMMUNITY_DIFFICULTIES[number])) query = query.eq('difficulty', difficulty!);
  query = sort === 'helpful'
    ? query.order('helpful_count', { ascending: false }).order('created_at', { ascending: false })
    : query.order('created_at', { ascending: false });

  const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) return Response.json({ error: 'Could not load approved interview experiences.' }, { status: 503 });
  return Response.json({ posts: data || [], page, pageSize, total: count || 0 });
}

/** Accept a structured, guideline-compliant experience and hold it for human review before publication. */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to share an interview experience.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community submissions are not configured on this site.' }, { status: 503 });
  const body = await readCommunityJson(request);
  const validated = validateCommunityPost(body);
  if (!validated.ok) return Response.json({ error: validated.message }, { status: 400 });
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community contribution limit reached. Try again tomorrow.' }, { status: 429 });

  const db = createSupabaseAdminClient();
  try {
    const restriction = await activeCommunityRestriction(db, user.id);
    if (restriction) return Response.json({ error: 'This account cannot submit community content right now.' }, { status: 403 });
  } catch {
    return Response.json({ error: 'Could not verify community account status.' }, { status: 503 });
  }
  const { error: consentError } = await db.from('community_guideline_acceptance').upsert({
    user_id: user.id, version: '2026-11-29', accepted_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (consentError) return Response.json({ error: 'Could not save guideline acceptance.' }, { status: 503 });
  const value = validated.value;
  const { data, error } = await db.from('community_posts').insert({
    author_id: user.id,
    category_slug: value.categorySlug,
    company: value.company,
    job_title: value.jobTitle,
    industry: value.industry,
    interview_month: value.interviewMonth,
    experience_level: value.experienceLevel,
    interview_format: value.interviewFormat,
    interview_stages: value.interviewStages,
    difficulty: value.difficulty,
    technical_topics: value.technicalTopics,
    behavioral_topics: value.behavioralTopics,
    coding_topics: value.codingTopics,
    experience: value.experience,
    preparation_advice: value.preparationAdvice,
    do_differently: value.doDifferently,
    outcome: value.outcome,
    anonymous: value.anonymous,
    display_name: value.displayName,
  }).select('id').single();
  if (error || !data) return Response.json({ error: 'Could not submit this interview experience.' }, { status: 503 });
  return Response.json({ id: data.id, status: 'pending' }, { status: 201 });
}
