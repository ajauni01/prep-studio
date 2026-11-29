import { noStore, requireAdmin } from '@/lib/roles';
import { readCommunityJson } from '@/lib/community-server';
import { createSupabaseAdminClient, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pageSize = 20;
const postFields = 'id,author_id,category_slug,company,job_title,industry,experience_level,interview_format,interview_stages,difficulty,technical_topics,behavioral_topics,coding_topics,experience,preparation_advice,do_differently,outcome,anonymous,display_name,status,research_visible,created_at';

function pageOffset(params: URLSearchParams, name: string) {
  const page = Number(params.get(name) || 0);
  return Number.isSafeInteger(page) && page >= 0 ? Math.min(page, 10_000) * pageSize : 0;
}

/** Load a paginated moderation queue for a verified administrator only. */
export async function GET(request: Request) {
  let moderator;
  try {
    moderator = await requireAdmin(request);
  } catch {
    return Response.json({ error: 'Role verification unavailable.' }, { status: 503, headers: noStore });
  }
  if (!moderator) return Response.json({ error: 'Administrator access required.' }, { status: 403, headers: noStore });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'The server Supabase secret key is required for moderation.' }, { status: 503, headers: noStore });

  const db = createSupabaseAdminClient();
  const params = new URL(request.url).searchParams;
  const pages = {
    pending: pageOffset(params, 'pending'),
    approved: pageOffset(params, 'approved'),
    comments: pageOffset(params, 'comments'),
    reports: pageOffset(params, 'reports'),
    restrictions: pageOffset(params, 'restrictions'),
    actions: pageOffset(params, 'actions'),
  };
  const [postsResult, approvedPostsResult, commentsResult, reportsResult, restrictionsResult, actionsResult] = await Promise.all([
    db.from('community_posts').select(postFields, { count: 'exact' }).eq('status', 'pending').order('created_at').range(pages.pending, pages.pending + pageSize - 1),
    db.from('community_posts').select(postFields, { count: 'exact' }).eq('status', 'approved').order('updated_at', { ascending: false }).range(pages.approved, pages.approved + pageSize - 1),
    db.from('community_comments').select('id,post_id,parent_id,author_id,body,anonymous,display_name,status,created_at', { count: 'exact' }).eq('status', 'pending').order('created_at').range(pages.comments, pages.comments + pageSize - 1),
    db.from('community_reports').select('id,reporter_id,post_id,comment_id,reason,details,status,created_at', { count: 'exact' }).in('status', ['open', 'reviewing']).order('created_at').range(pages.reports, pages.reports + pageSize - 1),
    db.from('community_restrictions').select('user_id,moderator_id,reason,expires_at,created_at', { count: 'exact' }).order('created_at', { ascending: false }).range(pages.restrictions, pages.restrictions + pageSize - 1),
    db.from('community_moderation_actions').select('id,moderator_id,target_type,target_id,action,note,created_at', { count: 'exact' }).order('created_at', { ascending: false }).range(pages.actions, pages.actions + pageSize - 1),
  ]);
  if ([postsResult.error, approvedPostsResult.error, commentsResult.error, reportsResult.error, restrictionsResult.error, actionsResult.error].some(Boolean)) {
    return Response.json({ error: 'Could not load the community moderation queue.' }, { status: 503, headers: noStore });
  }

  const reports = reportsResult.data || [];
  const postIds = [...new Set(reports.map(report => report.post_id).filter((id): id is string => !!id))];
  const commentIds = [...new Set(reports.map(report => report.comment_id).filter((id): id is string => !!id))];
  const [reportedPosts, reportedComments] = await Promise.all([
    postIds.length ? db.from('community_posts').select('id,company,job_title,experience,status').in('id', postIds) : Promise.resolve({ data: [], error: null }),
    commentIds.length ? db.from('community_comments').select('id,post_id,body,status').in('id', commentIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (reportedPosts.error || reportedComments.error) return Response.json({ error: 'Could not load reported content.' }, { status: 503, headers: noStore });
  const postById = new Map((reportedPosts.data || []).map(post => [post.id, post]));
  const commentById = new Map((reportedComments.data || []).map(comment => [comment.id, comment]));
  return Response.json({
    posts: postsResult.data || [],
    approvedPosts: approvedPostsResult.data || [],
    comments: commentsResult.data || [],
    reports: reports.map(report => ({
      ...report,
      target: report.post_id ? postById.get(report.post_id) || null : report.comment_id ? commentById.get(report.comment_id) || null : null,
    })),
    restrictions: restrictionsResult.data || [],
    actions: actionsResult.data || [],
    counts: {
      pending: postsResult.count || 0,
      approved: approvedPostsResult.count || 0,
      comments: commentsResult.count || 0,
      reports: reportsResult.count || 0,
      restrictions: restrictionsResult.count || 0,
      actions: actionsResult.count || 0,
    },
  }, { headers: noStore });
}

/** Apply an audited, transactional moderation decision after server-side role verification. */
export async function PATCH(request: Request) {
  let moderator;
  try {
    moderator = await requireAdmin(request);
  } catch {
    return Response.json({ error: 'Role verification unavailable.' }, { status: 503, headers: noStore });
  }
  if (!moderator) return Response.json({ error: 'Administrator access required.' }, { status: 403, headers: noStore });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'The server Supabase secret key is required for moderation.' }, { status: 503, headers: noStore });
  const body = await readCommunityJson(request, 3000);
  const targetType = body?.targetType;
  const targetId = body?.targetId;
  const action = body?.action;
  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  const expiresAt = body?.expiresAt === null || body?.expiresAt === undefined || body?.expiresAt === ''
    ? null
    : typeof body.expiresAt === 'string' && Number.isFinite(Date.parse(body.expiresAt))
      ? new Date(body.expiresAt).toISOString()
      : undefined;
  const validActions: Record<string, string[]> = {
    post: ['approve', 'reject', 'remove', 'restore', 'research_approve'],
    comment: ['approve', 'reject', 'remove', 'restore'],
    report: ['report_review', 'report_resolve', 'report_dismiss'],
    account: ['restrict', 'unrestrict'],
  };
  if (typeof targetType !== 'string' || !validActions[targetType] || typeof targetId !== 'string' ||
      !uuidPattern.test(targetId) || typeof action !== 'string' || !validActions[targetType].includes(action) ||
      note.length > 1000 || expiresAt === undefined ||
      (targetType === 'account' && action === 'restrict' && note.length < 3)) {
    return Response.json({ error: 'Choose a valid moderation action and target.' }, { status: 400, headers: noStore });
  }

  const { data, error } = await createSupabaseAdminClient().rpc('moderate_prep_studio_community_item', {
    p_moderator_id: moderator.id,
    p_target_type: targetType,
    p_target_id: targetId,
    p_action: action,
    p_note: note,
    p_expires_at: expiresAt,
  });
  if (error || data !== true) return Response.json({ error: 'Could not apply that moderation action. Refresh the queue and try again.' }, { status: 409, headers: noStore });
  return Response.json({ updated: true }, { headers: noStore });
}
