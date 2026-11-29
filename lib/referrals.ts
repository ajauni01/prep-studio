const accountIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const referralCodePattern = /^[0-9a-f]{32}$/;

/** Recognize the invitation URL format used to show the welcome message on the landing page. */
export function isReferralCode(value: string | null | undefined): value is string {
  return typeof value === 'string' && referralCodePattern.test(value);
}

/** Use an explicitly configured HTTPS site origin when sharing links from previews or local builds. */
function configuredSiteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured?.startsWith('https://')) return null;
  try {
    const site = new URL(configured);
    if (site.username || site.password || site.pathname !== '/' || site.search || site.hash) return null;
    return site.origin;
  } catch {
    return null;
  }
}

/** Create a stable invitation URL with an opaque code so the account UUID stays out of the link. */
export async function getReferralLink(userId: string, currentOrigin: string): Promise<string> {
  const accountId = userId.trim().toLowerCase();
  if (!accountIdPattern.test(accountId)) throw new Error('Could not create a referral link.');
  const input = new TextEncoder().encode(`prep-studio:referral:v1:${accountId}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', input);
  const code = Array.from(new Uint8Array(digest, 0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  const link = new URL('/', configuredSiteOrigin() ?? currentOrigin);
  link.searchParams.set('ref', code);
  return link.toString();
}
