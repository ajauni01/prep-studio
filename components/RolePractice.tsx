"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ROLE_FAMILIES, isRoleFamily, type RoleFamilyId } from "@/lib/role-families";
import { recordPrepStudioEvent } from "@/lib/analytics-client";

import { rolePracticeSamples } from "@/lib/role-practice";

/**
 * Offers a local sample question and answer checklist before plan setup.
 * Drafts stay in this component and are kept separately for each selected role family.
 */
export default function RolePractice({ onStart }: { onStart: (role: RoleFamilyId) => void }) {
  const [role, setRole] = useState<RoleFamilyId>("software");
  const [answers, setAnswers] = useState<Partial<Record<RoleFamilyId, string>>>({});
  const practiceEventTracked = useRef(false);
  const sample = rolePracticeSamples[role];

  return (
    <section id="free-practice" className="role-practice" aria-labelledby="role-practice-title" tabIndex={-1}>
      <div className="role-practice-intro">
        <h2 id="role-practice-title">Try a question for your role</h2>
        <p>Pick your field, draft an answer, and see what a strong answer covers. Your draft stays on this page.</p>
      </div>
      <div className="role-practice-card">
        <label htmlFor="role-practice-family">Your field</label>
        <select id="role-practice-family" value={role} onChange={(event) => {
          // Validate the select value before it is used to look up a sample question.
          if (isRoleFamily(event.target.value)) setRole(event.target.value);
        }}>
          {ROLE_FAMILIES.map((family) => <option key={family.id} value={family.id}>{family.label}</option>)}
        </select>
        <p className="role-practice-question" aria-live="polite">{sample.prompt}</p>
        <label htmlFor="role-practice-answer">Your answer</label>
        <textarea id="role-practice-answer" rows={3} maxLength={2000} placeholder="Start with what you’d do first." value={answers[role] ?? ""}
          onChange={(event) => {
            if (!practiceEventTracked.current && event.target.value) {
              practiceEventTracked.current = true;
              recordPrepStudioEvent('practice_started');
            }
            setAnswers((previous) => ({ ...previous, [role]: event.target.value }));
          }} />
        <details key={role}>
          <summary>See the answer checklist</summary>
          <ul>{sample.checks.map((item) => <li key={item}>{item}</li>)}</ul>
        </details>
        <div className="role-practice-actions">
          <button type="button" className="rr-btn rr-btn-outline" onClick={() => onStart(role)}>
            Build my plan <ArrowRight aria-hidden="true" size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
