import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { readPublicSupabaseConfig, validatePublicSupabaseConfig } from '../lib/supabase-config.ts';

const schemaChecks = [
  ['workspaces table', '/rest/v1/workspaces?select=id&limit=0'],
  ['user_roles table', '/rest/v1/user_roles?select=user_id&limit=0'],
  ['community guideline acceptance', '/rest/v1/community_guideline_acceptance?select=user_id&limit=0'],
  ['community submissions', '/rest/v1/community_posts?select=id&limit=0'],
  ['community comments', '/rest/v1/community_comments?select=id&limit=0'],
  ['community votes', '/rest/v1/community_helpful_votes?select=post_id&limit=0'],
  ['community bookmarks', '/rest/v1/community_bookmarks?select=post_id&limit=0'],
  ['community reports', '/rest/v1/community_reports?select=id&limit=0'],
  ['community moderation actions', '/rest/v1/community_moderation_actions?select=id&limit=0'],
  ['community restrictions', '/rest/v1/community_restrictions?select=user_id&limit=0'],
  ['workspace sync function', '/rest/v1/rpc/sync_prep_workspaces?p_workspaces=%5B%5D'],
  ['signed-in quota function', '/rest/v1/rpc/consume_my_prep_studio_daily_limit?p_kind=generate&p_limit=0'],
];
const publicSchemaChecks = [
  ['community categories', '/rest/v1/community_categories?select=slug&limit=0'],
  ['approved community posts view', '/rest/v1/community_public_posts?select=id&limit=0'],
  ['approved community comments view', '/rest/v1/community_public_comments?select=id&limit=0'],
];

// Make an anonymous request with the publishable key, a bounded wait, and redirects disabled.
async function get({ url, key }, path) {
  try {
    return await fetch(`${url}${path}`, {
      headers: { apikey: key, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error('Could not reach the Supabase API. Check the project URL, network, and project status.');
  }
}

// Check that an exposed Data API object denies anonymous access and report missing migrations separately.
async function checkSchema(config, [label, path]) {
  const response = await get(config, path);
  const body = await response.json().catch(() => null);
  if ([401, 403].includes(response.status) && body?.code === '42501') return;
  if (response.ok) {
    throw new Error(`The ${label} accepted an anonymous request. Review the migration grants.`);
  }
  if (response.status === 404) {
    throw new Error(`The ${label} is missing from the Data API. Check that the migrations are applied and the public schema is exposed.`);
  }
  throw new Error(`The Data API could not check the ${label} (HTTP ${response.status}). Check the project's Data API settings.`);
}

/** Check that intentionally public community views are readable without exposing base tables. */
async function checkPublicSchema(config, [label, path]) {
  const response = await get(config, path);
  if (response.ok) return;
  if (response.status === 404) {
    throw new Error(`The ${label} is missing from the Data API. Check that the community migration is applied and the public schema is exposed.`);
  }
  throw new Error(`The ${label} was not publicly readable (HTTP ${response.status}). Check the safe-view grants.`);
}

try {
  // Load the project environment before checking Auth and the expected Data API objects.
  for (const name of ['.env.local', '.env']) {
    const file = new URL(`../${name}`, import.meta.url);
    if (existsSync(file)) loadEnvFile(file);
  }

  validatePublicSupabaseConfig();
  const config = readPublicSupabaseConfig();
  if (!config) {
    throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local or the environment.');
  }

  const response = await get(config, '/auth/v1/settings');
  const settings = await response.json().catch(() => null);
  if (!response.ok || !settings?.external) {
    throw new Error(`Supabase Auth settings were unavailable (HTTP ${response.status}). Check that the public key and URL belong to the same project.`);
  }
  console.log('Supabase Auth accepted the project URL and public key.');

  await Promise.all(schemaChecks.map(check => checkSchema(config, check)));
  await Promise.all(publicSchemaChecks.map(check => checkPublicSchema(config, check)));
  console.log('Private workspace, community, and moderation tables deny anonymous requests; only safe community views are public.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
