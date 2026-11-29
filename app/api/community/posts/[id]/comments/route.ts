import { createPublicCommunityClient, readCommunityJson, activeCommunityRestriction } from '@/lib/community-server';
import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Return only moderator-approved comments on an approved post. */
export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const db = createPublicCommunityClient();
  if (!db) return Response.json({ error: 'Community browsing requires a configured Supabase project.' }, { status: 503 });
  const { data: post, error: postError } = await db.from('community_public_posts').select('id').eq('id', id).maybeSingle();
  if (postError) return Response.json({ error: 'Could not verify this interview experience.' }, { status: 503 });
  if (!post) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const { data, error } = await db.from('community_public_comments')
    .select('id,post_id,parent_id,body,author_label,created_at').eq('post_id', id).order('created_at').limit(100);
  if (error) return Response.json({ error: 'Could not load approved comments.' }, { status: 503 });
  return Response.json({ comments: data || [] });
}

/** Submit a comment or reply for review; the service never publishes it before moderation. */
export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to join the discussion.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community comments are not configured.' }, { status: 503 });
  const body = await readCommunityJson(request, 3000);
  const comment = typeof body?.body === 'string' ? body.body.trim() : '';
  const anonymous = body?.anonymous === undefined ? true : body.anonymous;
  const displayName = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
  const parentId = body?.parentId === null || body?.parentId === undefined || body?.parentId === '' ? null : body.parentId;
  if (comment.length < 2 || comment.length > 1200 || typeof anonymous !== 'boolean' || displayName.length > 80 ||
      (parentId !== null && (typeof parentId !== 'string' || !uuidPattern.test(parentId)))) {
    return Response.json({ error: 'Comments must be 2–1,200 characters and use valid reply details.' }, { status: 400 });
  }
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community contribution limit reached. Try again tomorrow.' }, { status: 429 });
  const db = createSupabaseAdminClient();
  try {
    const restriction = await activeCommunityRestriction(db, user.id);
    if (restriction) return Response.json({ error: 'This account cannot submit community content right now.' }, { status: 403 });
  } catch {
    return Response.json({ error: 'Could not verify community account status.' }, { status: 503 });
  }
  const { data: post, error: postError } = await db.from('community_posts').select('id,status').eq('id', id).maybeSingle();
  if (postError) return Response.json({ error: 'Could not verify this interview experience.' }, { status: 503 });
  if (!post || post.status !== 'approved') return Response.json({ error: 'Comments are available only on published experiences.' }, { status: 404 });
  if (parentId) {
    const { data: parent, error: parentError } = await db.from('community_comments')
      .select('id,post_id,status').eq('id', parentId).maybeSingle();
    if (parentError) return Response.json({ error: 'Could not verify the reply target.' }, { status: 503 });
    if (!parent || parent.post_id !== id || parent.status !== 'approved') return Response.json({ error: 'Reply target not found.' }, { status: 404 });
  }
  const { data, error } = await db.from('community_comments').insert({
    post_id: id,
    parent_id: parentId,
    author_id: user.id,
    body: comment,
    anonymous,
    display_name: anonymous ? null : displayName || null,
  }).select('id').single();
  if (error || !data) return Response.json({ error: 'Could not submit this comment.' }, { status: 503 });
  return Response.json({ id: data.id, status: 'pending' }, { status: 201 });
}
