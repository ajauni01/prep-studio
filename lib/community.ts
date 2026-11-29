export const COMMUNITY_CATEGORIES = [
  { slug: 'software-engineering', name: 'Software engineering', description: 'Backend, frontend, full-stack, and platform engineering interviews.' },
  { slug: 'data-and-analytics', name: 'Data and analytics', description: 'Data science, analytics, machine learning, and data engineering interviews.' },
  { slug: 'product-and-design', name: 'Product and design', description: 'Product management, UX, UI, and research interviews.' },
  { slug: 'security-and-it', name: 'Security and IT', description: 'Cybersecurity, systems, networking, and IT interviews.' },
  { slug: 'cloud-and-devops', name: 'Cloud and DevOps', description: 'Infrastructure, reliability, cloud, and DevOps interviews.' },
  { slug: 'gis-and-geospatial', name: 'GIS and geospatial', description: 'GIS, remote sensing, surveying, and geospatial interviews.' },
  { slug: 'business-and-operations', name: 'Business and operations', description: 'Operations, consulting, finance, and business interviews.' },
  { slug: 'health-and-science', name: 'Health and science', description: 'Healthcare, laboratory, and scientific interviews.' },
  { slug: 'other', name: 'Other', description: 'Interview experiences that do not fit another category.' },
] as const;

export const COMMUNITY_STAGES = [
  'application', 'recruiter-screen', 'technical', 'behavioral', 'coding',
  'system-design', 'take-home', 'onsite', 'final', 'other',
] as const;
export const COMMUNITY_EXPERIENCE_LEVELS = ['intern', 'entry', 'mid', 'senior', 'lead', 'executive'] as const;
export const COMMUNITY_FORMATS = ['video', 'phone', 'onsite', 'panel', 'take-home', 'mixed', 'other'] as const;
export const COMMUNITY_DIFFICULTIES = ['manageable', 'moderate', 'challenging', 'very_challenging'] as const;
export const COMMUNITY_OUTCOMES = ['offer', 'rejected', 'pending', 'prefer_not_to_disclose'] as const;

export type CommunityPostInput = {
  categorySlug: typeof COMMUNITY_CATEGORIES[number]['slug'];
  company: string;
  jobTitle: string;
  industry: string;
  interviewMonth: string | null;
  experienceLevel: typeof COMMUNITY_EXPERIENCE_LEVELS[number];
  interviewFormat: typeof COMMUNITY_FORMATS[number];
  interviewStages: string[];
  difficulty: typeof COMMUNITY_DIFFICULTIES[number];
  technicalTopics: string[];
  behavioralTopics: string[];
  codingTopics: string[];
  experience: string;
  preparationAdvice: string;
  doDifferently: string;
  outcome: typeof COMMUNITY_OUTCOMES[number] | null;
  anonymous: boolean;
  displayName: string | null;
};

type Validation<T> = { ok: true; value: T } | { ok: false; message: string };
const allowed = <T extends readonly string[]>(value: unknown, values: T): value is T[number] =>
  typeof value === 'string' && values.includes(value);

function text(value: unknown, max: number, min = 0): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized.length >= min && normalized.length <= max ? normalized : null;
}

function stringList(value: unknown, maxItems: number, maxLength: number): string[] | null {
  if (!Array.isArray(value) || value.length > maxItems || !value.every((item): item is string => typeof item === 'string')) return null;
  const result = [...new Set(value.map(item => item.trim()).filter(Boolean))];
  return result.every(item => item.length <= maxLength) ? result : null;
}

/** Validate a community submission without silently accepting or truncating user-written content. */
export function validateCommunityPost(value: unknown): Validation<CommunityPostInput> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, message: 'Submit a valid interview experience.' };
  const input = value as Record<string, unknown>;
  const company = text(input.company, 120, 2);
  const jobTitle = text(input.jobTitle, 120, 2);
  const industry = text(input.industry ?? '', 80);
  const experience = text(input.experience, 4000, 50);
  const preparationAdvice = text(input.preparationAdvice ?? '', 3000);
  const doDifferently = text(input.doDifferently ?? '', 2000);
  const displayName = text(input.displayName ?? '', 80);
  const interviewStages = stringList(input.interviewStages ?? [], COMMUNITY_STAGES.length, 32);
  const technicalTopics = stringList(input.technicalTopics ?? [], 12, 60);
  const behavioralTopics = stringList(input.behavioralTopics ?? [], 12, 60);
  const codingTopics = stringList(input.codingTopics ?? [], 12, 60);
  const category = COMMUNITY_CATEGORIES.find(item => item.slug === input.categorySlug);
  const interviewMonth = input.interviewMonth === '' || input.interviewMonth === null || input.interviewMonth === undefined
    ? null
    : typeof input.interviewMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(input.interviewMonth)
      ? `${input.interviewMonth}-01`
      : undefined;
  const anonymous = input.anonymous === undefined ? true : input.anonymous;
  if (!company || !jobTitle || industry === null || !experience || preparationAdvice === null || doDifferently === null || displayName === null ||
      !interviewStages || !technicalTopics || !behavioralTopics || !codingTopics || !category ||
      !allowed(input.experienceLevel, COMMUNITY_EXPERIENCE_LEVELS) ||
      !allowed(input.interviewFormat, COMMUNITY_FORMATS) ||
      !allowed(input.difficulty, COMMUNITY_DIFFICULTIES) ||
      interviewStages.some(stage => !COMMUNITY_STAGES.includes(stage as typeof COMMUNITY_STAGES[number])) ||
      (input.outcome !== null && input.outcome !== undefined && !allowed(input.outcome, COMMUNITY_OUTCOMES)) ||
      interviewMonth === undefined || typeof anonymous !== 'boolean') {
    return { ok: false, message: 'Check the required fields, selected options, and character limits.' };
  }
  if (input.guidelinesAccepted !== true) return { ok: false, message: 'Accept the community guidelines before submitting.' };
  return {
    ok: true,
    value: {
      categorySlug: category.slug,
      company,
      jobTitle,
      industry,
      interviewMonth,
      experienceLevel: input.experienceLevel,
      interviewFormat: input.interviewFormat,
      interviewStages,
      difficulty: input.difficulty,
      technicalTopics,
      behavioralTopics,
      codingTopics,
      experience,
      preparationAdvice,
      doDifferently,
      outcome: input.outcome ? input.outcome as CommunityPostInput['outcome'] : null,
      anonymous,
      displayName: anonymous ? null : displayName || null,
    },
  };
}

/** Restrict search input to ordinary words before passing it to PostgreSQL full-text search. */
export function cleanCommunitySearch(value: string | null) {
  return (value || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}
