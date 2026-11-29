"use client";

import { CalendarCheck, Check, Circle } from 'lucide-react';

const checklistItems = [
  { id: 'logistics', label: 'Confirm the interview time, format, and meeting link.' },
  { id: 'setup', label: 'Check your internet, camera, microphone, and quiet space.' },
  { id: 'role', label: 'Review the job description and the roadmap’s top priorities.' },
  { id: 'stories', label: 'Choose three authentic examples you can explain with STAR.' },
  { id: 'questions', label: 'Pick two thoughtful questions to ask the interviewer.' },
  { id: 'materials', label: 'Keep your résumé and a few notes nearby.' },
];

/** Save a lightweight interview-day checklist alongside the current workspace. */
export default function InterviewDayChecklist({
  values, onChange,
}: {
  values: Record<string, boolean>;
  onChange: (id: string, checked: boolean) => void;
}) {
  const completed = checklistItems.filter(item => values[item.id]).length;
  return <section className="panel pc-interview-checklist" aria-labelledby="interview-checklist-heading">
    <div className="panel-title-row"><div><div className="section-kicker">A CALM LAST CHECK</div><h2 id="interview-checklist-heading">Interview-day checklist</h2></div><CalendarCheck size={21} aria-hidden="true"/></div>
    <p>{completed} of {checklistItems.length} checked · saved with this workspace</p>
    <progress aria-label="Interview-day checklist progress" max={checklistItems.length} value={completed}/>
    <ul>{checklistItems.map(item => <li key={item.id}>
      <label><input type="checkbox" checked={!!values[item.id]} onChange={event => onChange(item.id, event.target.checked)}/>{values[item.id] ? <Check size={15} aria-hidden="true"/> : <Circle size={15} aria-hidden="true"/>}<span>{item.label}</span></label>
    </li>)}</ul>
  </section>;
}
