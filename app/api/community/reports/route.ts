import { createPublicCommunityClient, readCommunityJson } from '@/lib/community-server';
import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reasons = ['personal_information', 'confidential_content', 'harassment', 'spam', 'inaccurate_or_harmful', 'other'];

/** Report a published post or comment for human moderation without exposing reporter identity. */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to report community content.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community reporting is not configured.' }, { status: 503 });
  const body = await readCommunityJson(request, 1800);
  const type = body?.targetType;
  const targetId = body?.targetId;
  const reason = body?.reason;
  const details = typeof body?.details === 'string' ? body.details.trim() : '';
  if (!['post', 'comment'].includes(String(type)) || typeof targetId !== 'string' || !uuidPattern.test(targetId) ||
      typeof reason !== 'string' || !reasons.includes(reason) || details.length > 1000) {
    return Response.json({ error: 'Choose a valid report reason and target.' }, { status: 400 });
  }
  if (!await checkLimit(`user:${user.id}`, 'community', request)) return Response.json({ error: 'Community report limit reached. Try again tomorrow.' }, { status: 429 });

  const publicDb = createPublicCommunityClient();
  if (!publicDb) return Response.json({ error: 'Community browsing requires a configured Supabase project.' }, { status: 503 });
  const target = type === 'post'
    ? await publicDb.from('community_public_posts').select('id').eq('id', targetId).maybeSingle()
    : await publicDb.from('community_public_comments').select('id').eq('id', targetId).maybeSingle();
  if (target.error) return Response.json({ error: 'Could not verify the report target.' }, { status: 503 });
  if (!target.data) return Response.json({ error: 'Published content not found.' }, { status: 404 });
  const { error } = await createSupabaseAdminClient().from('community_reports').insert({
    reporter_id: user.id,
    post_id: type === 'post' ? targetId : null,
    comment_id: type === 'comment' ? targetId : null,
    reason,
    details,
  });
  if (error?.code === '23505') return Response.json({ error: 'You have already reported this content.' }, { status: 409 });
  if (error) return Response.json({ error: 'Could not submit this report.' }, { status: 503 });
  return Response.json({ submitted: true }, { status: 201 });
}
