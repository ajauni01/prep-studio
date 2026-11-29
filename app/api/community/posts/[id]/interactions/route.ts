import { createPublicCommunityClient, readCommunityJson } from '@/lib/community-server';
import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Save or remove a helpful vote or bookmark for an approved post and the signed-in user. */
export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to interact with community experiences.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community interactions are not configured.' }, { status: 503 });
  const body = await readCommunityJson(request, 512);
  if (!['helpful', 'bookmark'].includes(String(body?.type)) || typeof body?.active !== 'boolean') {
    return Response.json({ error: 'Choose a valid interaction.' }, { status: 400 });
  }
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community interaction limit reached. Try again tomorrow.' }, { status: 429 });

  const admin = createSupabaseAdminClient();
  const { data: post, error: postError } = await admin.from('community_posts').select('id,author_id,status').eq('id', id).maybeSingle();
  if (postError) return Response.json({ error: 'Could not verify this interview experience.' }, { status: 503 });
  if (!post || post.status !== 'approved') return Response.json({ error: 'Interview experience not found.' }, { status: 404 });
  const helpful = body.type === 'helpful';
  if (helpful && post.author_id === user.id) return Response.json({ error: 'You cannot vote on your own experience.' }, { status: 403 });
  const table = helpful ? 'community_helpful_votes' : 'community_bookmarks';
  if (body.active) {
    const { error } = await admin.from(table).upsert({ user_id: user.id, post_id: id }, { onConflict: 'user_id,post_id', ignoreDuplicates: true });
    if (error) return Response.json({ error: 'Could not save this interaction.' }, { status: 503 });
  } else {
    const { error } = await admin.from(table).delete().eq('user_id', user.id).eq('post_id', id);
    if (error) return Response.json({ error: 'Could not remove this interaction.' }, { status: 503 });
  }
  if (helpful) {
    const publicDb = createPublicCommunityClient();
    if (!publicDb) return Response.json({ error: 'Could not refresh the helpful count.' }, { status: 503 });
    const { data: updated, error } = await publicDb.from('community_public_posts').select('helpful_count').eq('id', id).single();
    if (error) return Response.json({ error: 'Could not refresh the helpful count.' }, { status: 503 });
    return Response.json({ type: body.type, active: body.active, helpfulCount: updated.helpful_count });
  }
  return Response.json({ type: body.type, active: body.active });
}
