import { safePublicUrl } from './company-links';
import type { PrepWorkspace, ResearchFinding } from './types';

type PracticeSource = {
  kind: 'reported' | 'context';
  title: string;
  url: string;
  detail?: string;
};

export type BehavioralPrompt = {
  id: string;
  topic: string;
  prompt: string;
  scenario?: string;
  checks?: string[];
  source?: PracticeSource;
};

const generalPrompts: BehavioralPrompt[] = [
  { id: 'behavioral-practice:ownership', topic: 'Ownership', prompt: 'Tell me about a mistake you took responsibility for. What did you do next?' },
  { id: 'behavioral-practice:collaboration', topic: 'Collaboration', prompt: 'Tell me about a time you disagreed with a teammate. How did you work through it?' },
  { id: 'behavioral-practice:priorities', topic: 'Priorities', prompt: 'Describe a time two important deadlines competed for your attention. How did you decide what to do first?' },
];

const findingPrompts: { category: ResearchFinding['category']; topic: string; prompt: string }[] = [
  { category: 'culture', topic: 'Teamwork', prompt: 'Tell me about a time you demonstrated this way of working with a team. What did you contribute, and what changed?' },
  { category: 'role', topic: 'Past experience', prompt: 'Tell me about a time you handled a responsibility similar to the one described here. What did you own, and what was the result?' },
  { category: 'technology', topic: 'Learning', prompt: 'Tell me about a time you adapted to a new tool or process like the one described here. How did you put it to use?' },
  { category: 'recent-news', topic: 'Handling change', prompt: 'Tell me about a time you adapted when your team faced a change like this. What did you do to keep work on track?' },
  { category: 'company', topic: 'Business judgment', prompt: 'Tell me about a time you helped a team solve a problem in a setting like the one described here. How did you judge the outcome?' },
];

/** Compare evidence and question text without case, punctuation, or spacing differences. */
function normalize(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Select standalone interview reports that clearly ask for an example of past behavior. */
function asksForExperience(prompt: string) {
  return /\b(?:a time|an example|a situation|an instance) (?:when|where|in which|you)\b|\bhow did you (?:handle|approach|respond|manage|resolve|prioritize)\b/i.test(prompt);
}

/** Build the list from workspace evidence and retain existing question IDs for saved drafts and progress. */
export function getBehavioralPractice(workspace: PrepWorkspace) {
  const { research } = workspace;
  const hasCompanyResearch = research.searchPerformed && research.verification === 'source-linked' && research.identityConfirmed === true;
  const links = new Map<string, string>();
  const evidence = new Map<string, { title: string; url: string }>();
  if (hasCompanyResearch) {
    for (const source of research.sources) {
      const url = safePublicUrl(source.url);
      if (url) links.set(url, source.title);
    }
    // A citation must be both in the evidence ledger and in the public source list before it can appear here.
    for (const item of research.evidence ?? []) {
      const url = safePublicUrl(item.url);
      if (url && links.has(url) && item.kind === 'source-citation' && item.excerpt.trim()) {
        evidence.set(item.id, { url, title: item.title.trim() || links.get(url)?.trim() || new URL(url).hostname });
      }
    }
  }

  const reports = new Map<string, BehavioralPrompt>();
  for (const [index, report] of (research.reportedQuestions ?? []).entries()) {
    const citation = evidence.get(report.evidenceId);
    const key = normalize(report.question);
    if (!citation || citation.url !== safePublicUrl(report.sourceUrl) || !key || reports.has(key)) continue;
    reports.set(key, {
      id: `behavioral-practice:report:${report.evidenceId}:${index}`,
      topic: 'Past experience', prompt: report.question,
      source: { ...citation, kind: 'reported' },
    });
  }

  const sourced: BehavioralPrompt[] = [];
  const general: BehavioralPrompt[] = [];
  const shown = new Set<string>();
  for (const question of workspace.data.questions) {
    if (question.category !== 'behavioral') continue;
    const key = normalize(question.question);
    if (!key || shown.has(key)) continue;
    const item = { id: question.id, topic: question.topic, prompt: question.question, scenario: question.scenario, checks: question.signals };
    const report = reports.get(key);
    if (report?.source) {
      sourced.push({ ...item, scenario: undefined, source: report.source });
    } else {
      // The exact audited topic and a shared evidence URL establish a source for the topic of this practice question.
      const urls = new Set(question.supportingSources?.map(safePublicUrl));
      const topic = (research.topics ?? []).find((entry) => normalize(entry.topic) === normalize(question.topic));
      const citation = topic?.evidenceIds.map((id) => evidence.get(id)).find((entry) => entry && urls.has(entry.url));
      if (citation && topic) sourced.push({ ...item, source: { ...citation, kind: 'context', detail: topic.reason } });
      else general.push(item);
    }
    shown.add(key);
  }

  // A suitable audited report can be useful even when the generated assessment did not include its question.
  for (const [key, report] of reports) {
    if (!shown.has(key) && asksForExperience(report.prompt)) sourced.push(report);
  }

  // Use distinct source-backed themes to supply practice when the public record has few reported questions.
  for (const definition of findingPrompts) {
    if (sourced.length >= 3) break;
    for (const finding of research.findings ?? []) {
      if (finding.category !== definition.category || finding.status !== 'source-linked' || !finding.statement.trim()) continue;
      const citation = finding.evidenceIds.map((id) => evidence.get(id)).find(Boolean);
      if (!citation) continue;
      sourced.push({
        id: `behavioral-practice:context:${finding.id}`, topic: definition.topic, prompt: definition.prompt,
        source: { ...citation, kind: 'context', detail: finding.statement },
      });
      break;
    }
  }

  // List public interview reports before prompts written from role and company context.
  sourced.sort((a, b) => Number(b.source?.kind === 'reported') - Number(a.source?.kind === 'reported'));
  for (const item of generalPrompts) {
    if (sourced.length + general.length >= 3) break;
    if (!shown.has(normalize(item.prompt))) general.push(item);
  }
  return { sourced, general, hasCompanyResearch };
}
