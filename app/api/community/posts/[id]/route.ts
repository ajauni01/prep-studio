import { COMMUNITY_CATEGORIES, validateCommunityPost } from '@/lib/community';
import { createPublicCommunityClient, readCommunityJson } from '@/lib/community-server';
import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const publicFields = 'id,category_slug,category_name,company,job_title,industry,interview_month,experience_level,interview_format,interview_stages,difficulty,technical_topics,behavioral_topics,coding_topics,experience,preparation_advice,do_differently,outcome,anonymous,author_label,research_visible,created_at,updated_at,helpful_count,comment_count';
const privateFields = 'id,category_slug,company,job_title,industry,interview_month,experience_level,interview_format,interview_stages,difficulty,technical_topics,behavioral_topics,coding_topics,experience,preparation_advice,do_differently,outcome,anonymous,display_name,status,research_visible,created_at,updated_at';

/** Return an approved post or the authenticated owner's own unpublished post, never another draft. */
export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const publicDb = createPublicCommunityClient();
  if (!publicDb) return Response.json({ error: 'Community browsing requires a configured Supabase project.' }, { status: 503 });
  const { data: post, error } = await publicDb.from('community_public_posts').select(publicFields).eq('id', id).maybeSingle();
  if (error) return Response.json({ error: 'Could not load this interview experience.' }, { status: 503 });

  const user = await getAuthenticatedUser(_request);
  if (post) {
    let hasHelpful = false;
    let bookmarked = false;
    let isAuthor = false;
    let responsePost = post;
    if (user && supabaseAdminConfigured()) {
      const db = createSupabaseAdminClient();
      const [voteResult, savedResult, ownerResult] = await Promise.all([
        db.from('community_helpful_votes').select('post_id').eq('post_id', id).eq('user_id', user.id).maybeSingle(),
        db.from('community_bookmarks').select('post_id').eq('post_id', id).eq('user_id', user.id).maybeSingle(),
        db.from('community_posts').select('id').eq('id', id).eq('author_id', user.id).maybeSingle(),
      ]);
      if (voteResult.error || savedResult.error || ownerResult.error) return Response.json({ error: 'Could not load your community interactions.' }, { status: 503 });
      hasHelpful = !!voteResult.data;
      bookmarked = !!savedResult.data;
      isAuthor = !!ownerResult.data;
      if (isAuthor) {
        const { data: ownPost, error: ownError } = await db.from('community_posts').select(privateFields)
          .eq('id', id).eq('author_id', user.id).single();
        if (ownError || !ownPost) return Response.json({ error: 'Could not load your interview experience.' }, { status: 503 });
        const categoryName = COMMUNITY_CATEGORIES.find(category => category.slug === ownPost.category_slug)?.name;
        if (!categoryName) return Response.json({ error: 'Could not load your interview experience.' }, { status: 503 });
        responsePost = {
          ...ownPost,
          category_name: categoryName,
          author_label: ownPost.anonymous ? 'Anonymous candidate' : ownPost.display_name || 'Community member',
          helpful_count: post.helpful_count,
          comment_count: post.comment_count,
          research_visible: post.research_visible,
        };
      }
    }
    return Response.json({ post: responsePost, hasHelpful, bookmarked, isAuthor });
  }

  if (!user || !supabaseAdminConfigured()) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const { data: ownPost, error: ownerError } = await createSupabaseAdminClient()
    .from('community_posts').select(privateFields).eq('id', id).eq('author_id', user.id).maybeSingle();
  if (ownerError) return Response.json({ error: 'Could not load your submission.' }, { status: 503 });
  if (!ownPost) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const categoryName = COMMUNITY_CATEGORIES.find(category => category.slug === ownPost.category_slug)?.name;
  if (!categoryName) return Response.json({ error: 'Could not load your interview experience.' }, { status: 503 });
  return Response.json({
    post: {
      ...ownPost,
      category_name: categoryName,
      author_label: ownPost.anonymous ? 'Anonymous candidate' : ownPost.display_name || 'Community member',
      helpful_count: 0,
      comment_count: 0,
    },
    hasHelpful: false,
    bookmarked: false,
    isAuthor: true,
  });
}

/** Let an author edit their own post; every edit returns it to review and removes research eligibility. */
export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to edit your interview experience.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community editing is not configured.' }, { status: 503 });
  const validated = validateCommunityPost(await readCommunityJson(request));
  if (!validated.ok) return Response.json({ error: validated.message }, { status: 400 });
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community contribution limit reached. Try again tomorrow.' }, { status: 429 });
  const value = validated.value;
  const { data, error } = await createSupabaseAdminClient().from('community_posts').update({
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
    status: 'pending',
    research_visible: false,
    updated_at: new Date().toISOString(),
  }).eq('id', id).eq('author_id', user.id).select('id').maybeSingle();
  if (error) return Response.json({ error: 'Could not update this interview experience.' }, { status: 503 });
  if (!data) return Response.json({ error: 'Only your own interview experiences can be edited.' }, { status: 404 });
  return Response.json({ id: data.id, status: 'pending' });
}

/** Delete only the authenticated author's post and its dependent public interactions. */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to delete your interview experience.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community deletion is not configured.' }, { status: 503 });
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community contribution limit reached. Try again tomorrow.' }, { status: 429 });
  const { data, error } = await createSupabaseAdminClient().from('community_posts')
    .delete().eq('id', id).eq('author_id', user.id).select('id').maybeSingle();
  if (error) return Response.json({ error: 'Could not delete this interview experience.' }, { status: 503 });
  if (!data) return Response.json({ error: 'Only your own interview experiences can be deleted.' }, { status: 404 });
  return Response.json({ deleted: true });
}
