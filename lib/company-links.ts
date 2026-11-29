export const COMPANY_LINK_LIMITS = { companyUrl: 250, jobUrl: 400 } as const;

type LinkField = keyof typeof COMPANY_LINK_LIMITS;
type CompanyLinksResult =
  | { ok: true; companyUrl: string; jobUrl: string }
  | { ok: false; field: LinkField; message: string };

/** Normalize an HTTPS research URL and strip its in-page fragment before citing it. */
export function safePublicUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hostname.endsWith(".")) return null;
    if (!url.hostname.includes(".") || url.hostname.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return null;
    if (/^(localhost|0x[0-9a-f]+|\d+(?:\.\d+){0,3}|\[.*\])$/i.test(url.hostname)) return null;
    if (/\.(?:localhost|local|test|invalid|example|internal)$/i.test(url.hostname)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

/** Read a submitted link and keep a posting’s query or fragment intact for the user. */
function readCompanyLink(value: unknown, field: LinkField): string | null {
  const link = typeof value === "string" ? value.trim() : "";
  if (link.length > COMPANY_LINK_LIMITS[field] || !/^https:\/\//i.test(link) || /[\s\\]/.test(link)) return null;
  return safePublicUrl(link) ? link : null;
}

/** Validate the two public links required when a user creates a targeted interview plan. */
export function validateCompanyLinks(profile: unknown): CompanyLinksResult {
  const input = profile && typeof profile === "object" ? profile as Partial<Record<LinkField, unknown>> : {};
  const companyUrl = readCompanyLink(input.companyUrl, "companyUrl");
  if (!companyUrl) return { ok: false, field: "companyUrl", message: "Enter a public company website starting with https://." };
  const jobUrl = readCompanyLink(input.jobUrl, "jobUrl");
  if (!jobUrl) return { ok: false, field: "jobUrl", message: "Enter a public job posting link starting with https://." };
  return { ok: true, companyUrl, jobUrl };
}
