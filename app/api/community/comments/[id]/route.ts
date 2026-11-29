import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';
import { readCommunityJson } from '@/lib/community-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ id: string }> };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Let an author edit their comment; edits return to moderation before being shown publicly. */
export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Comment not found.' }, { status: 404 });
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to edit your comment.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community editing is not configured.' }, { status: 503 });
  const body = await readCommunityJson(request, 3000);
  const text = typeof body?.body === 'string' ? body.body.trim() : '';
  if (text.length < 2 || text.length > 1200) return Response.json({ error: 'Comments must be 2–1,200 characters.' }, { status: 400 });
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community contribution limit reached. Try again tomorrow.' }, { status: 429 });
  const { data, error } = await createSupabaseAdminClient().from('community_comments').update({
    body: text,
    status: 'pending',
    updated_at: new Date().toISOString(),
  }).eq('id', id).eq('author_id', user.id).select('id').maybeSingle();
  if (error) return Response.json({ error: 'Could not update this comment.' }, { status: 503 });
  if (!data) return Response.json({ error: 'Only your own comments can be edited.' }, { status: 404 });
  return Response.json({ id: data.id, status: 'pending' });
}

/** Delete only a comment authored by the authenticated caller. */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return Response.json({ error: 'Comment not found.' }, { status: 404 });
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to delete your comment.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community deletion is not configured.' }, { status: 503 });
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community contribution limit reached. Try again tomorrow.' }, { status: 429 });
  const { data, error } = await createSupabaseAdminClient().from('community_comments')
    .delete().eq('id', id).eq('author_id', user.id).select('id').maybeSingle();
  if (error) return Response.json({ error: 'Could not delete this comment.' }, { status: 503 });
  if (!data) return Response.json({ error: 'Only your own comments can be deleted.' }, { status: 404 });
  return Response.json({ deleted: true });
}
