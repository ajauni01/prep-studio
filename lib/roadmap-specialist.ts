/** Evidence-first, bounded roadmap strategist. No extra AI request or unverified hiring claims. */
import type {Profile,Research} from './types';

export interface RoadmapStrategy {
  priorities:{topic:string;reason:string;evidenceIds:string[];basis:'source-linked'|'user-supplied'}[];
  interviewEmphasis:string;
  cautions:string[];
}
/** Build a bounded study strategy that records whether each priority comes from research or the candidate. */
export function createRoadmapStrategy(profile:Profile,research:Research):RoadmapStrategy {
  const priorities:RoadmapStrategy['priorities']=[];
  const seen=new Set<string>();
  // Keep the first entry per topic so later candidate inputs cannot replace an evidence-backed priority.
  const add=(topic:string,reason:string,evidenceIds:string[],basis:RoadmapStrategy['priorities'][number]['basis'])=>{
    const t=topic.trim().slice(0,90),key=t.toLowerCase();
    if(t.length<2||seen.has(key)||priorities.length>=12)return;
    seen.add(key);priorities.push({topic:t,reason:reason.slice(0,240),evidenceIds,basis});
  };
  for(const t of research.topics||[]){
    if((t.evidenceIds||[]).length) add(t.topic,t.reason,t.evidenceIds,'source-linked');
  }
  // User-provided job descriptions are useful for priorities but are NOT verified company claims.
  const wanted=(profile.stack||[]).slice(0,10);
  for(const skill of wanted){
    if(profile.jobDescription.toLowerCase().includes(skill.toLowerCase()))add(skill,`The candidate-provided job description mentions ${skill}. Verify the current posting before assuming an interview emphasis.`,[],'user-supplied');
  }
  const emphasis=profile.interviewStyle||'mixed';
  const cautions=['A suggested roadmap is not the employer\'s official interview syllabus.'];
  if(!(research.reportedQuestions||[]).length)cautions.push('No exact company interview questions passed the firsthand-report evidence check.');
  if(priorities.length===0)cautions.push('Few role-specific skills were established; ask for an official job posting before relying on the suggested topics.');
  return {priorities,interviewEmphasis:emphasis,cautions};
}
