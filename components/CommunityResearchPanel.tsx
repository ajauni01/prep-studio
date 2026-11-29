"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, MessageCircle } from 'lucide-react';

type Experience = {
  id: string;
  category_name: string;
  company: string;
  job_title: string;
  interview_month: string | null;
  experience_level: string;
  interview_stages: string[];
  difficulty: string;
  experience: string;
  preparation_advice: string;
  author_label: string;
  created_at: string;
};

/** Keep moderator-approved candidate reports visibly separate from independently sourced company findings. */
export default function CommunityResearchPanel({
  company, role, savedIds, onSave,
}: {
  company: string;
  role: string;
  savedIds: string[];
  onSave: (id: string, saved: boolean) => void;
}) {
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ company, role });
    void fetch(`/api/community/research?${params}`, { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load approved community context.');
        setExperiences(result.experiences as Experience[]);
        setStatus('ready');
      }).catch(reason => {
        if (!controller.signal.aborted) {
          setStatus('unavailable');
          console.error('Approved community context could not be loaded.');
        }
      });
    return () => controller.abort();
  }, [company, role]);

  return <section className="panel pc-community-research" aria-labelledby="community-research-heading">
    <div className="section-kicker">CANDIDATE COMMUNITY · SEPARATE FROM SOURCED FINDINGS</div>
    <h3 id="community-research-heading">Candidate-reported experiences</h3>
    <p>These are self-reported experiences, not verified employer questions or source-backed company facts. They are not sent to an AI provider.</p>
    {status === 'loading' && <p role="status">Checking approved experiences…</p>}
    {status === 'unavailable' && <p role="status">Approved community context is currently unavailable.</p>}
    {status === 'ready' && !experiences.length && <p>No moderator-approved community reports match this company and role yet.</p>}
    {experiences.map(item => <article className="pc-community-report" key={item.id}>
      <div><strong>{item.company} · {item.job_title}</strong><span>{item.author_label} · {item.experience_level} level · {item.difficulty.replaceAll('_', ' ')}</span></div>
      <p>{item.experience}</p>
      {item.preparation_advice && <p><strong>Preparation advice:</strong> {item.preparation_advice}</p>}
      <div className="pc-community-actions">
        <Link href={`/community/${item.id}`}><MessageCircle size={14}/> Read discussion</Link>
        <button type="button" onClick={() => onSave(item.id, !savedIds.includes(item.id))}>
          {savedIds.includes(item.id) ? <BookmarkCheck size={14}/> : <Bookmark size={14}/>}
          {savedIds.includes(item.id) ? 'Saved to this workspace' : 'Save to this workspace'}
        </button>
      </div>
    </article>)}
  </section>;
}
