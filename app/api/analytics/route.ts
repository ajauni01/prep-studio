import { createHmac } from 'node:crypto';
import { checkLimit } from '@/lib/server';
import { createSupabaseAdminClient, supabaseAdminConfigured } from '@/lib/supabase-server';
import { readCommunityJson } from '@/lib/community-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const events = new Set([
  'landing_view', 'plan_started', 'plan_created', 'demo_opened', 'duration_selected',
  'practice_started', 'mock_started', 'community_view', 'community_posted', 'community_helpful',
]);

/** Store only allowlisted aggregate event totals; never persist request bodies, accounts, or source IPs. */
export async function POST(request: Request) {
  if (!supabaseAdminConfigured()) return Response.json({ error: 'Privacy-safe analytics are not configured.' }, { status: 503 });
  const body = await readCommunityJson(request, 512);
  const event = body?.event;
  if (typeof event !== 'string' || !events.has(event)) return Response.json({ error: 'Choose a supported analytics event.' }, { status: 400 });

  const forwardedIp = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : request.headers.get('x-forwarded-for');
  const address = forwardedIp?.split(',')[0]?.trim().slice(0, 64) || 'local';
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const identity = secret
    ? `analytics:${createHmac('sha256', secret).update(address).digest('hex')}`
    : 'analytics:local';
  if (!await checkLimit(identity, 'analytics', request)) return Response.json({ error: 'Analytics event limit reached.' }, { status: 429 });

  const { data, error } = await createSupabaseAdminClient().rpc('record_prep_studio_landing_event', { p_event: event });
  if (error || data !== true) return Response.json({ error: 'Could not record this aggregate event.' }, { status: 503 });
  return Response.json({ recorded: true }, { status: 202 });
}
