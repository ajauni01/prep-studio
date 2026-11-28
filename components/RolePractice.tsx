"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ROLE_FAMILIES, isRoleFamily, type RoleFamilyId } from "@/lib/role-families";

import { rolePracticeSamples } from "@/lib/role-practice";

export default function RolePractice({ onStart }: { onStart: (role: RoleFamilyId) => void }) {
  const [role, setRole] = useState<RoleFamilyId>("software");
  const [answers, setAnswers] = useState<Partial<Record<RoleFamilyId, string>>>({});
  const sample = rolePracticeSamples[role];

  return (
    <section id="free-practice" className="role-practice" aria-labelledby="role-practice-title">
      <div className="role-practice-intro">
        <h2 id="role-practice-title">Practice a question for your role</h2>
        <p>Try a sample interview question and compare your answer with a short checklist. Your draft stays on this page.</p>
        <button className="rr-btn rr-btn-outline" onClick={() => onStart(role)}>
          Build my interview plan <ArrowRight aria-hidden="true" size={17} />
        </button>
      </div>
      <div className="role-practice-card">
        <label htmlFor="role-practice-family">Role family</label>
        <select id="role-practice-family" value={role} onChange={(event) => {
          if (isRoleFamily(event.target.value)) setRole(event.target.value);
        }}>
          {ROLE_FAMILIES.map((family) => <option key={family.id} value={family.id}>{family.label}</option>)}
        </select>
        <p className="role-practice-question" aria-live="polite">{sample.prompt}</p>
        <label htmlFor="role-practice-answer">Your answer</label>
        <textarea id="role-practice-answer" rows={3} maxLength={2000} value={answers[role] ?? ""}
          onChange={(event) => setAnswers((previous) => ({ ...previous, [role]: event.target.value }))} />
        <details key={role}>
          <summary>What a strong answer covers</summary>
          <ul>{sample.checks.map((item) => <li key={item}>{item}</li>)}</ul>
        </details>
      </div>
    </section>
  );
}
