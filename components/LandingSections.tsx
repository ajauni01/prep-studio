"use client";

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Check, Code2, Compass, FileSearch, Headphones, Map, Mic, ShieldCheck, Sparkles } from 'lucide-react';
import { PRESET_DAYS, preparationTargets } from '@/lib/roadmap';
import { recordPrepStudioEvent } from '@/lib/analytics-client';
import styles from './LandingSections.module.css';

type Props = { onBuildPlan: () => void; onExploreDemo: () => void };
type SampleTab = 'roadmap' | 'technical' | 'behavioral' | 'coding' | 'mock' | 'company';

const durationNames: Record<number, string> = { 1: '1 Day · Cram Mode', 3: '3 Days', 7: '7 Days · Default', 14: '14 Days', 30: '1 Month' };
const samplePlan: Record<SampleTab, { label: string; title: string; description: string; items: string[] }> = {
  roadmap: { label: 'Roadmap', title: 'A clear plan, not a pile of tabs', description: 'A fictional full-stack role sample. Switch duration to see targets and priorities adapt.', items: ['Review the job requirements and company context', 'Practice role-specific technical questions', 'Rehearse concise, authentic behavioral examples', 'Complete a coding problem and review edge cases'] },
  technical: { label: 'Technical', title: 'Explain your reasoning', description: 'Sample technical prompt · fictional marketplace scenario', items: ['Two customers try to buy the last item. How would you prevent an oversell?', 'Start with atomic database updates, then explain idempotency and failure handling.'] },
  behavioral: { label: 'Behavioral', title: 'Use examples that are yours', description: 'Sample behavioral prompt · no invented candidate story', items: ['Tell me about a time you had to resolve a disagreement on a project.', 'Structure a real example with context, your actions, and a verifiable result.'] },
  coding: { label: 'Coding', title: 'Practice with useful feedback', description: 'Sample exercise preview · not executed in this landing-page demo', items: ['Count the frequency of each value in an array.', 'Discuss empty input, tie-breaking, expected O(n) time, and O(k) space.'] },
  mock: { label: 'Mock interview', title: 'Rehearse the full conversation', description: 'A condensed mock interview is available in the workspace; this preview does not use a microphone.', items: ['1 · Introduction', '2 · Behavioral round', '3 · Technical round', '4 · Coding round with integrated IDE', '5 · Your questions for the interviewer'] },
  company: { label: 'Company insights', title: 'Know what is known — and what is not', description: 'Fictional example only. A real research workspace links its claims to public sources.', items: ['Review the company’s public products and stated priorities.', 'Separate source-backed findings from unknowns.', 'Use self-reported community experiences only when approved and clearly labeled.'] },
};

const roleSamples = [
  { role: 'Software engineering', question: 'How would you design a reliable API for a high-traffic workflow?' },
  { role: 'Data & analytics', question: 'How would you validate a metric before using it to guide a decision?' },
  { role: 'GIS & geospatial', question: 'How would you check whether two spatial datasets use compatible coordinate systems?' },
  { role: 'Security & IT', question: 'How would you investigate an alert while preserving evidence and limiting impact?' },
];

const faqs = [
  { question: 'What do I need to build a plan?', answer: 'Add the company name, role, company website, and job posting link. Upload a résumé when you create the plan so behavioral practice can reflect your experience.' },
  { question: 'Are the interview questions guaranteed to be asked?', answer: 'No. Practice questions are not guarantees. Research findings include their sources and confidence, and community stories remain self-reported rather than independently verified.' },
  { question: 'Can I change my preparation duration?', answer: 'Yes. Choose 1, 3, 7, 14, or 30 days. Seven days is the default. Changing duration updates targets and priorities without removing existing questions, answers, or progress.' },
  { question: 'Is my résumé or private workspace used for analytics?', answer: 'No. First-party analytics record allowlisted aggregate event totals only. Résumés, answers, transcripts, account identifiers, and plan content are not included.' },
  { question: 'Do I need a paid subscription?', answer: 'Self-guided practice is available without a subscription. Research, AI feedback, audio, and hosted coding depend on the services configured by the site operator and may have usage limits.' },
];

/** Present a transparent, hands-on tour of plan building, study modes, and role-based practice. */
export default function LandingSections({ onBuildPlan, onExploreDemo }: Props) {
  const [selectedDays, setSelectedDays] = useState(7);
  const [sampleTab, setSampleTab] = useState<SampleTab>('roadmap');
  const [roleIndex, setRoleIndex] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const [showAnswer, setShowAnswer] = useState(false);
  const targets = preparationTargets(selectedDays);
  const sample = samplePlan[sampleTab];

  function chooseDuration(days: number) {
    setSelectedDays(days);
    recordPrepStudioEvent('duration_selected');
  }

  function chooseTab(tab: SampleTab) {
    setSampleTab(tab);
    setShowAnswer(false);
  }

  function toggleSampleItem(item: string) {
    setChecked(current => current.includes(item) ? current.filter(value => value !== item) : [...current, item]);
  }

  return <div className={styles.landing}>
    <section className={styles.transition} aria-labelledby="landing-transition-title">
      <div><p className={styles.eyebrow}>FROM SCATTERED TO READY</p><h2 id="landing-transition-title">Less guessing. More useful practice.</h2><p>Turn the job post, company research, and your experience into one focused interview preparation workspace.</p></div>
      <div className={styles.transformation}>
        <article><span>BEFORE</span><strong>Tabs, generic questions, and uncertainty</strong><p>Research and practice disconnected from the role.</p></article>
        <ArrowRight aria-hidden="true"/>
        <article><span>WITH PREP STUDIO</span><strong>A roadmap matched to this interview</strong><p>Clear priorities, relevant practice, and progress in one place.</p></article>
      </div>
    </section>

    <section className={styles.workspaceDemo} aria-labelledby="landing-demo-title">
      <div className={styles.sectionIntro}>
        <p className={styles.eyebrow}>TRY THE WORKSPACE</p>
        <h2 id="landing-demo-title">Explore the plan before you build one</h2>
        <p>Switch durations and sections. This sample is illustrative and does not change or save your interview plan.</p>
      </div>
      <div className={styles.durationSelector} role="group" aria-label="Sample preparation duration">
        {PRESET_DAYS.map(days => <button key={days} type="button" className={selectedDays === days ? styles.durationActive : ''} aria-pressed={selectedDays === days} onClick={() => chooseDuration(days)}>
          <strong>{durationNames[days]}</strong>{days === 7 && <small>Recommended default</small>}
        </button>)}
      </div>
      <div className={styles.previewFrame}>
        <div className={styles.previewHeader}>
          <div><span className={styles.previewDot}/><span className={styles.previewDot}/><span className={styles.previewDot}/></div>
          <strong>Sample plan · Full-Stack Engineer</strong>
          <span>Illustrative</span>
        </div>
        <div className={styles.previewBody}>
          <nav className={styles.previewTabs} aria-label="Sample workspace sections">
            {(Object.keys(samplePlan) as SampleTab[]).map(tab => {
              const Icon = tab === 'roadmap' ? Map : tab === 'technical' ? Code2 : tab === 'behavioral' ? BookOpen : tab === 'coding' ? Code2 : tab === 'mock' ? Headphones : FileSearch;
              return <button key={tab} type="button" className={sampleTab === tab ? styles.previewTabActive : ''} aria-pressed={sampleTab === tab} onClick={() => chooseTab(tab)}><Icon size={15} aria-hidden="true"/>{samplePlan[tab].label}</button>;
            })}
          </nav>
          <div className={styles.previewContent}>
            <div className={styles.previewTitle}><span>{selectedDays === 1 ? 'CRAM MODE' : `${selectedDays} DAY PREPARATION`}</span><h3>{sample.title}</h3><p>{sample.description}</p></div>
            <div className={styles.targetRow} aria-label="Recommended practice targets">
              <div><strong>{targets.technical}</strong><span>Technical</span></div>
              <div><strong>{targets.behavioral}</strong><span>Behavioral</span></div>
              <div><strong>{targets.coding}</strong><span>Coding</span></div>
            </div>
            {sampleTab === 'roadmap' && <div className={styles.priorityList}>
              <div><span>Must Know</span><strong>Role essentials, résumé stories, and likely topics</strong></div>
              <div><span>Should Know</span><strong>Common follow-ups and relevant trade-offs</strong></div>
              <div><span>Good to Know</span><strong>Extra depth when time allows</strong></div>
            </div>}
            {sampleTab === 'technical' && <>
              <blockquote>{sample.items[0]}</blockquote>
              <button type="button" className={styles.revealButton} onClick={() => setShowAnswer(value => !value)}>{showAnswer ? 'Hide approach' : 'Reveal a concise approach'}</button>
              {showAnswer && <p className={styles.answer}>Use an atomic conditional update and check the affected row. Then discuss idempotency, transaction boundaries, and what happens if payment fails.</p>}
            </>}
            {sampleTab !== 'technical' && <ul className={styles.sampleItems}>{sample.items.map(item => <li key={item}><Check size={15} aria-hidden="true"/>{item}</li>)}</ul>}
            {sampleTab === 'roadmap' && <div className={styles.progressChecklist}>
              <strong>Preview checklist <small>not saved</small></strong>
              {sample.items.slice(0, 3).map(item => <label key={item}><input type="checkbox" checked={checked.includes(item)} onChange={() => toggleSampleItem(item)}/>{item}</label>)}
            </div>}
            {selectedDays === 1 && <div className={styles.cramNote}><Sparkles size={16}/> Cram Mode puts verified reports, essential role concepts, résumé questions, high-priority coding, company context, and concise answers first.</div>}
          </div>
        </div>
      </div>
      <button type="button" className={styles.demoButton} onClick={() => { recordPrepStudioEvent('demo_opened'); onExploreDemo(); }}>Open the full sample workspace <ArrowRight size={17}/></button>
    </section>

    <section className={styles.roleSection} aria-labelledby="role-section-title">
      <div className={styles.sectionIntro}><p className={styles.eyebrow}>PRACTICE FOR YOUR ROLE</p><h2 id="role-section-title">Not just interview questions. The right ones.</h2><p>Explore a few representative practice prompts. Start a plan to personalize the full roadmap to the role, job posting, and résumé.</p></div>
      <div className={styles.roleGrid}>
        <div className={styles.rolePicker} role="tablist" aria-label="Sample role families">
          {roleSamples.map((sampleRole, index) => <button key={sampleRole.role} type="button" role="tab" aria-selected={roleIndex === index} onClick={() => setRoleIndex(index)}>{sampleRole.role}<ArrowRight size={15}/></button>)}
        </div>
        <article className={styles.rolePrompt} role="tabpanel">
          <Compass size={21} aria-hidden="true"/><p className={styles.eyebrow}>{roleSamples[roleIndex].role} · SAMPLE</p>
          <h3>{roleSamples[roleIndex].question}</h3>
          <p>Practice explaining your assumptions, approach, trade-offs, and how you would validate the result.</p>
          <button type="button" className={styles.revealButton} onClick={onBuildPlan}>Build a role-specific plan <ArrowRight size={15}/></button>
        </article>
      </div>
    </section>

    <section className={styles.featureSection}>
      <div className={styles.sectionIntro}><p className={styles.eyebrow}>PREPARE END TO END</p><h2>One place to go from research to rehearsal</h2></div>
      <div className={styles.featureGrid}>
        <article><FileSearch/><h3>Company research</h3><p>Open source links, distinguish evidence from unknowns, and keep public reporting separate from practice.</p></article>
        <article><BookOpen/><h3>Technical & behavioral</h3><p>Study targeted questions and rehearse examples rooted in your own experience.</p></article>
        <article><Code2/><h3>Coding practice</h3><p>Work through problems, edge cases, and code review in the workspace IDE.</p></article>
        <article><Mic/><h3>Mock interviews</h3><p>Rehearse an introduction, behavioral and technical rounds, coding, and candidate Q&A.</p></article>
        <article><Map/><h3>Adaptable roadmap</h3><p>Choose from one day to one month. Keep your saved questions, answers, and progress as the plan adapts.</p></article>
        <article><ShieldCheck/><h3>Visible boundaries</h3><p>Know what is sourced, what is generated practice, and what is only self-reported.</p></article>
      </div>
    </section>

    <section className={styles.trustSection}>
      <div><p className={styles.eyebrow}>RESEARCH WITH CONTEXT</p><h2>Useful evidence, without pretending to know more than we do.</h2><p>Company claims should point to public sources. Generated prompts are practice, not leaked or guaranteed questions. Community experiences are reviewed self-reports—not verified statements from employers.</p></div>
      <div className={styles.evidenceCards}>
        <article><strong>Source-backed</strong><span>Open public references for company context.</span></article>
        <article><strong>Role-aligned practice</strong><span>Generated prompts are labeled as practice.</span></article>
        <article><strong>Self-reported</strong><span>Candidate stories retain their own attribution and limits.</span></article>
      </div>
    </section>

    <section className={styles.communitySection}>
      <div><p className={styles.eyebrow}>LEARN TOGETHER</p><h2>Candidate experiences, with care.</h2><p>Browse moderated, self-reported interview experiences or share a summary that helps another candidate prepare. Posts are reviewed before publication.</p></div>
      <Link href="/community">Explore the candidate community <ArrowRight size={17}/></Link>
    </section>

    <section className={styles.faqSection}>
      <div className={styles.sectionIntro}><p className={styles.eyebrow}>GOOD TO KNOW</p><h2>Frequently asked questions</h2></div>
      <div className={styles.faqList}>{faqs.map(item => <details key={item.question}><summary>{item.question}<span>+</span></summary><p>{item.answer}</p></details>)}</div>
    </section>

    <section className={styles.finalCta}>
      <p className={styles.eyebrow}>YOUR NEXT INTERVIEW, MADE CLEARER</p>
      <h2>Know what to practice. Show up ready.</h2>
      <p>Build a plan around your role, your experience, and the company you’re meeting.</p>
      <div><button type="button" className={styles.primaryButton} onClick={() => { recordPrepStudioEvent('plan_started'); onBuildPlan(); }}>Build my preparation plan <ArrowRight size={17}/></button><button type="button" className={styles.secondaryButton} onClick={() => { recordPrepStudioEvent('demo_opened'); onExploreDemo(); }}>Explore a sample plan</button></div>
    </section>
  </div>;
}
