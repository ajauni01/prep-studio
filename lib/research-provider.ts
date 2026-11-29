import { auditCompanySources, searchCompanySources, type SourcedMemo } from './company-research-agent';
import { auditTavilyCompanySources, searchTavilyCompanySources, type TavilyMemo } from './tavily-research';

/** Select a complete search-and-audit pair for the requested provider, or null if credentials are missing. */
export function getResearchProvider() {
  const requested = process.env.RESEARCH_PROVIDER?.trim().toLowerCase() || 'openai';
  if (requested === 'openai' && process.env.OPENAI_API_KEY?.trim()) {
    return { kind: 'openai' as const, label: 'OpenAI citation-backed search', source: searchCompanySources, audit: auditCompanySources };
  }
  if (requested === 'tavily' && process.env.TAVILY_API_KEY?.trim() && process.env.GROQ_API_KEY?.trim()) {
    return {
      kind: 'tavily' as const, label: 'Tavily public sources and Groq evidence audit',
      source: searchTavilyCompanySources,
      // The paired Tavily search adds the passage groups and employer metadata its auditor needs.
      audit: (memo: SourcedMemo) => auditTavilyCompanySources(memo as TavilyMemo)
    };
  }
  return null;
}

export const researchUnavailable = 'Company research is not configured. Set an OpenAI key or enable Tavily with both Tavily and Groq keys.';
