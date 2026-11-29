/** Deterministic, post-generation QA gate. An LLM cannot upgrade its own claims into evidence. */
import type {GeneratedPack,Profile,Research} from './types';
import type {RoadmapStrategy} from './roadmap-specialist';

/** Compare question text consistently across capitalization and punctuation changes. */
const normalize=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/** Select the longer terms used to associate practice topics with audited evidence. */
const terms=(v:string)=>normalize(v).split(' ').filter(t=>t.length>=3);
/** Reject incomplete packs and update accepted packs in place with the audited source labels and findings. */
export function reviewGeneratedPackage(data:GeneratedPack,profile:Profile,research:Research,strategy:RoadmapStrategy):GeneratedPack {
 if(!data||!Array.isArray(data.questions)||!Array.isArray(data.quiz)||!Array.isArray(data.askInterviewer)||!Array.isArray(data.studyPlan))
   throw new Error('The generated interview package is incomplete.');
 if(data.questions.length<6||data.quiz.length<4||data.studyPlan.length!==7)
   throw new Error('The assessment specialist did not return a usable seven-day program. Please retry.');
 const known=new Set<string>();
 for(const q of data.questions){
   if(!q||typeof q.question!=='string'||typeof q.answer!=='string'||q.question.trim().length<12||q.answer.trim().length<12)
     throw new Error('Assessment quality review rejected an incomplete answer.');
   const k=normalize(q.question);
   if(known.has(k))throw new Error('Assessment quality review rejected repeated interview questions.');
   known.add(k);
 }
 const reports=research.reportedQuestions||[];
 // Reported status requires the question text to match an audited report at the same source URL.
 const reportMatches=(q:typeof data.questions[number])=>reports.some(r=>r.sourceUrl===q.sourceUrl&&normalize(r.question)===normalize(q.question));
 const evidenceById=new Map((research.evidence||[]).map(e=>[e.id,e]));
 // Related sources can support a topic even when the question itself is role-aligned practice.
 data.questions=data.questions.map(q=>{
   const reported=q.confidence==='publicly reported'&&!!q.sourceUrl&&reportMatches(q);
   const topic=new Set(terms(q.topic||''));
   const matches=(research.topics||[]).filter(t=>terms(t.topic).some(word=>topic.has(word)));
   const supportingSources=[...new Set(matches.flatMap(t=>t.evidenceIds).map(id=>evidenceById.get(id)?.url).filter((x):x is string=>!!x))].slice(0,3);
   const reportUrl=reported?q.sourceUrl:undefined;
   return {...q,format:q.format==='short'?'short' as const:'scenario' as const,
     confidence:reported?'publicly reported' as const:'role-aligned practice' as const,
     sourceUrl:reportUrl||'',supportingSources:reportUrl?[...new Set([reportUrl,...supportingSources])].slice(0,3):supportingSources};
 });
 // The questions author never gets to invent company research findings or culture claims.
 data.keyFindings=(research.findings||[]).map(f=>f.statement).slice(0,10);
 data.techSignals=(research.topics||[]).map(t=>t.topic).slice(0,12);
 data.culturalSignals=(research.findings||[]).filter(f=>f.category==='culture').map(f=>f.statement).slice(0,8);
 data.unknowns=[...(research.unknowns||[]),...strategy.cautions].slice(0,12);
 data.quiz=data.quiz.filter(q=>Array.isArray(q.options)&&q.options.length===4&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<4);
 if(data.quiz.length<4)throw new Error('Quality review rejected malformed multiple-choice questions.');
 if(data.studyPlan.some((day,i)=>day.day!==i+1||!Array.isArray(day.tasks)||day.tasks.length===0))
   throw new Error('Quality review rejected an incomplete daily roadmap.');
 return data;
}
