'use client';

import { useId } from 'react';
import { Check, ChevronDown, ExternalLink } from 'lucide-react';
import { getBehavioralPractice, type BehavioralPrompt } from '@/lib/behavioral-practice';
import type { PrepWorkspace } from '@/lib/types';
import styles from './BehavioralPractice.module.css';

type WorkspaceChange = (update: (current: PrepWorkspace) => PrepWorkspace) => void;

type PracticeListProps = {
  questions: BehavioralPrompt[];
  workspace: PrepWorkspace;
  onChange: WorkspaceChange;
};

/** Show the prompt and its source first, with the workspace-backed draft one click away. */
function PracticeList({ questions, workspace, onChange }: PracticeListProps) {
  const listId = useId();
  return (
    <ul className={styles.list}>
      {questions.map((question, index) => {
        const { id, source } = question;
        const done = Boolean(workspace.completed[id]);
        return (
          <li className={styles.question} key={id}>
            <div className={styles.meta}>
              <span>{question.topic}</span>
              {done && <span className={styles.done}><Check aria-hidden="true" size={15} /> Practiced</span>}
            </div>
            <h4>{question.prompt}</h4>
            {source && (
              <div className={styles.source}>
                {source.detail && <p>{source.detail}</p>}
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.kind === 'reported' ? 'Candidate report' : 'Source for this topic'} · {source.title}
                  <ExternalLink aria-hidden="true" size={13} />
                </a>
              </div>
            )}
            <details className={styles.draft} name={listId}>
              <summary><ChevronDown aria-hidden="true" size={16} /> {workspace.answers[id] ? 'Edit your draft' : 'Practice your answer'}</summary>
              {question.scenario && question.scenario !== question.prompt && <p>{question.scenario}</p>}
              <label htmlFor={`${listId}-draft-${index}`}>Your draft</label>
              <textarea
                id={`${listId}-draft-${index}`}
                rows={4}
                value={workspace.answers[id] ?? ''}
                onChange={(event) => {
                  const answer = event.target.value;
                  onChange((current) => ({ ...current, answers: { ...current.answers, [id]: answer } }));
                }}
                placeholder="What happened? What did you do? How did it turn out?"
              />
              <div className={styles.actions}>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => onChange((current) => ({ ...current, completed: { ...current.completed, [id]: !current.completed[id] } }))}
                >
                  {done ? 'Mark as unfinished' : 'Mark as practiced'}
                </button>
                {workspace.answers[id] && <span>Draft saved</span>}
              </div>
              {question.checks && question.checks.length > 0 && (
                <div className={styles.checklist}>
                  <strong>Check your answer</strong>
                  <ul>{question.checks.map((check, checkIndex) => <li key={checkIndex}>{check}</li>)}</ul>
                </div>
              )}
            </details>
          </li>
        );
      })}
    </ul>
  );
}

/** List behavioral prompts, distinguishing reported questions, company context, and general practice. */
export default function BehavioralPractice({ workspace, onChange, onResearch }: {
  workspace: PrepWorkspace;
  onChange: WorkspaceChange;
  onResearch?: () => void;
}) {
  const { sourced, general, hasCompanyResearch } = getBehavioralPractice(workspace);
  const headingId = useId();
  const total = sourced.length + general.length;
  const completed = [...sourced, ...general].filter((question) => workspace.completed[question.id]).length;
  return (
    <section className={`panel ${styles.practice}`} aria-labelledby={headingId}>
      <header className={styles.header}>
        <div>
          <h2 id={headingId}>Behavioral questions</h2>
          <p>Pick a real example. Describe the situation, your task, your action, and the result.</p>
        </div>
        <span className={styles.progress} role="status">{completed} of {total} practiced</span>
      </header>

      {sourced.length > 0 ? (
        <section className={styles.group}>
          <h3>Practice for {workspace.profile.company}</h3>
          <PracticeList questions={sourced} workspace={workspace} onChange={onChange} />
        </section>
      ) : (
        <div className={styles.empty}>
          <p>{hasCompanyResearch ? 'No public source in this plan supports a behavioral question yet.' : 'This plan uses general practice questions.'}</p>
          {onResearch ? (
            <button type="button" className="text-action" onClick={onResearch}>Research the company</button>
          ) : (
            <p>Choose Research the company when creating a plan to look for public sources.</p>
          )}
        </div>
      )}

      {general.length > 0 && (
        <section className={styles.group}>
          <h3>General practice</h3>
          <PracticeList questions={general} workspace={workspace} onChange={onChange} />
        </section>
      )}
    </section>
  );
}
