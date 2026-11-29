import { createSupabaseAdminClient, getAuthenticatedUser, supabaseAdminConfigured } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Return the signed-in user's contribution statuses and bookmark identifiers, never other users' drafts. */
export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return Response.json({ error: 'Sign in to view your community activity.' }, { status: 401 });
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Community account tools are not configured.' }, { status: 503 });
  const db = createSupabaseAdminClient();
  const [postsResult, commentsResult, bookmarksResult, helpfulResult] = await Promise.all([
    db.from('community_posts').select('id,company,job_title,status,created_at,updated_at').eq('author_id', user.id).order('created_at', { ascending: false }).limit(50),
    db.from('community_comments').select('id,post_id,body,status,created_at').eq('author_id', user.id).order('created_at', { ascending: false }).limit(50),
    db.from('community_bookmarks').select('post_id,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
    db.from('community_helpful_votes').select('post_id').eq('user_id', user.id).limit(100),
  ]);
  if (postsResult.error || commentsResult.error || bookmarksResult.error || helpfulResult.error) {
    return Response.json({ error: 'Could not load your community activity.' }, { status: 503 });
  }
  return Response.json({
    posts: postsResult.data || [],
    comments: commentsResult.data || [],
    bookmarks: bookmarksResult.data || [],
    helpfulVotes: helpfulResult.data || [],
  });
}
