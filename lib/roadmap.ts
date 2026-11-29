import type {PrepWorkspace,StudyDay,Question} from './types';
import {inferRoleFamily,roleFamilyDetails} from './role-families';

export type InterviewStyle = 'mixed'|'technical'|'behavioral'|'coding'|'scenario';
export type RoadmapKind = 'recommended'|'custom';
export type EvidenceType = 'job description'|'company research'|'reported interview'|'your skills'|'role practice'|'custom';
export type RoadmapItem = {
 id:string;title:string;minutes:number;category:string;completed:boolean;origin:'suggested'|'added';
 reason?:string;evidenceType?:EvidenceType;evidenceUrl?:string;
};
export type RoadmapDay = {day:number;title:string;focus:string;items:RoadmapItem[]};
export type Roadmap = {
 id:string;kind:RoadmapKind;totalDays:number;interviewStyle:InterviewStyle;title:string;days:RoadmapDay[];
 updatedAt:string;source:'research-based adaptation'|'company-specific adaptation'|'AI refined';
};
export const PRESET_DAYS=[1,3,7,14] as const;
export const INTERVIEW_STYLES:{value:InterviewStyle;label:string}[]=[
 {value:'mixed',label:'Mixed / not sure'},
 {value:'technical',label:'Technical Q&A'},
 {value:'coding',label:'Coding / practical test'},
 {value:'behavioral',label:'Behavioral / STAR'},
 {value:'scenario',label:'Case study / scenarios'},
];
/** Key saved plans by kind, duration, and interview format so their progress stays separate. */
export const roadmapKey=(kind:RoadmapKind,days:number,style:InterviewStyle)=>`${kind}:${days}:${style}`;
/** Create a new topic ID in the browser, including contexts without randomUUID support. */
const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`rm-${Date.now()}-${Math.random().toString(36).slice(2)}`;
/** Normalize comparison text while keeping letters and numbers from any language. */
const normalize=(s:string)=>s.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu,' ');
const STOP=new Set('a an and the or of by for with from to into in on at through build learn review prepare practice complete explain compare using use basic basics key core how what why concepts questions interview company employer technical behavioral scenario project role task fundamental fundamentals exercise day'.split(' '));
/** Extract the distinct topic words used for evidence matching. Common study vocabulary is excluded. */
const terms=(text:string)=>[...new Set(normalize(text).split(/\s+/).filter(w=>w.length>=2&&!STOP.has(w)))];
/** Count distinct topic words that also appear in the supplied evidence or profile text. */
function overlap(title:string,reference:string){
 const titleTerms=terms(title),hay=new Set(terms(reference));
 return titleTerms.filter(w=>hay.has(w)).length;
}
/** Give format-specific practice a ranking boost alongside its evidence score. */
const styleWeight=(s:string,style:InterviewStyle)=>{
 const t=s.toLowerCase();
 if(style==='behavioral')return /behavio|star|communicat|team|lead|conflict|story|stakeholder|project|collaborat|feedback|motivat/.test(t)?7:0;
 if(style==='coding')return /implement|problem solv|debug|algorithm|code|api|database|sql|query|dependency injection|unit test|practice/.test(t)?7:0;
 if(style==='scenario')return /scenario|case|trade.off|incident|workflow|situation|business|design|decision|troubleshoot/.test(t)?7:0;
 if(style==='technical')return /technical|architecture|system|database|sql|net|security|gis|cloud|framework|api|network|workflow/.test(t)?5:0;
 return 0;
};
/** Assign a display category and time-budget input to topics that have only a text description. */
const categoryOf=(s:string)=>/behavio|star|communicat|lead|conflict|collaborat/i.test(s)?'behavioral':/code|debug|sql|program|implement|algorithm|api/i.test(s)?'coding':/scenario|trade.off|incident|case|troubleshoot/i.test(s)?'scenario':'technical';
/** Normalize HTTPS source links and omit invalid links from roadmap evidence. */
const validHttp=(value:string|undefined)=>{if(!value)return undefined;try{const u=new URL(value);return u.protocol==='https:'?u.href:undefined;}catch{return undefined;}};

/** Evidence summary for the learner. Never equate a company's general technical stack with a confirmed interview question. */
export function roadmapEvidence(workspace:PrepWorkspace){
 const {profile,research,data}=workspace;
 const backed=!!research?.searchPerformed&&!!research.sources?.length&&research.verification!=='limited-provider';
 const refs=new Set((research?.sources||[]).map(s=>validHttp(s.url)));
 const reported=(data.questions||[]).filter(q=>q.confidence==='publicly reported'&&!!validHttp(q.sourceUrl)&&refs.has(validHttp(q.sourceUrl)));
 return {company:profile.company,jobDescription:!!profile.jobDescription?.trim(),sourceCount:backed?research.sources.length:0,
  signals:backed?(data.techSignals||[]).slice(0,6):[],reportedQuestions:reported.length,
  evidenceAvailable:!!profile.jobDescription?.trim()||backed};
}
/** Select the strongest available evidence for a topic and explain the resulting ranking to the learner. */
function evidenceFor(title:string,workspace:PrepWorkspace,matchedQuestion?:Question){
 const {profile,research,data}=workspace;
 const hasResearch=!!research?.searchPerformed&&!!research.sources?.length&&research.verification!=='limited-provider';
 const refs=new Set((research?.sources||[]).map(s=>validHttp(s.url)));
 const report=matchedQuestion?.confidence==='publicly reported'&&validHttp(matchedQuestion.sourceUrl)&&refs.has(validHttp(matchedQuestion.sourceUrl));
 if(report)return {score:22,evidenceType:'reported interview' as EvidenceType,
  reason:'A publicly reported interview question addresses this topic. It is not a guarantee of a future question.',evidenceUrl:validHttp(matchedQuestion?.sourceUrl)};
 const jdHits=profile.jobDescription?overlap(title,profile.jobDescription):0;
 if(jdHits)return {score:11+Math.min(8,jdHits*2),evidenceType:'job description' as EvidenceType,
  reason:'This topic matches requirements in the job description you supplied.',evidenceUrl:validHttp(profile.jobUrl)};
 const auditedTopic=hasResearch?(research.topics||[]).find(t=>overlap(title,t.topic)>=1):undefined;
 if(auditedTopic){
  const supporting=(research.evidence||[]).find(e=>auditedTopic.evidenceIds.includes(e.id));
  return {score:14,evidenceType:'company research' as EvidenceType,
   reason:`Source-linked research highlights ${auditedTopic.topic}: ${auditedTopic.reason}`,
   evidenceUrl:validHttp(supporting?.url)};
 }
 const researchHits=hasResearch?(data.techSignals||[]).reduce((sum,signal)=>Math.max(sum,overlap(title,signal)),0):0;
 if(researchHits)return {score:7+Math.min(7,researchHits*2),evidenceType:'company research' as EvidenceType,
  reason:'This topic matches a technical signal in the company research briefing; check the linked sources for context.'};
 const stackHits=profile.stack.reduce((sum,s)=>Math.max(sum,overlap(title,s)),0);
 if(stackHits)return {score:5+Math.min(4,stackHits),evidenceType:'your skills' as EvidenceType,
  reason:'This topic aligns with the technology stack you selected for this interview.'};
 const resumeHits=profile.background?overlap(title,profile.background):0;
 if(resumeHits)return {score:3,evidenceType:'your skills' as EvidenceType,
  reason:'This topic connects to experience in your résumé or background; prepare a concrete example.'};
 return {score:0,evidenceType:'role practice' as EvidenceType,
  reason:'Role-aligned preparation based on the question bank and interview format; not confirmed by employer sources.'};
}

/** Rank this workspace's study tasks and questions using source evidence and the selected format, then distribute them across a bounded schedule. */
export function makeRoadmap(workspace:PrepWorkspace,totalDays:number,interviewStyle:InterviewStyle='mixed',kind:RoadmapKind='recommended'):Roadmap{
 const days=Math.min(30,Math.max(1,Math.round(totalDays)||7));
 const {profile,data}=workspace;
 type Candidate={title:string;day:number;focus:string;category:string;question?:Question};
 const base:Candidate[]=(data.studyPlan||[]).flatMap((d:StudyDay)=>d.tasks.map(t=>({title:t,day:d.day,focus:d.focus||d.title,category:categoryOf(t)})));
 const seen=new Set<string>();
 // Preserve the first copy of each task so formatting variants cannot crowd out distinct topics.
 const candidates=base.filter(x=>{const k=normalize(x.title);if(!k||seen.has(k))return false;seen.add(k);return true;});
 // Even short roadmaps compare company-relevant question topics with the original generic seven-day tasks.
 const questionTopics:Candidate[]=(data.questions||[]).filter((q:Question)=>q.topic&&q.question).map(q=>({
  title:`Practice ${q.topic}: ${q.question}`,day:8,focus:q.topic,category:q.category,question:q
 }));
 for(const q of questionTopics){const k=normalize(q.title);if(!seen.has(k)){seen.add(k);candidates.push(q);}}
 if(!candidates.length){const f=roleFamilyDetails(profile.roleFamily||inferRoleFamily(profile.role));
  candidates.push(...f.topics.map((t,i)=>({title:`Review and practice ${t}`,day:1,focus:t,category:'technical'})));
 }
 const limit=days===1?5:days===2?9:days===3?12:days===7?24:Math.min(46,days*3);
 const ranked=candidates.map((x,i)=>({x,i,evidence:evidenceFor(x.title,workspace,x.question),
  style:styleWeight(x.title+' '+x.category,interviewStyle)}))
 .sort((a,b)=>((b.evidence.score*2+b.style)-(a.evidence.score*2+a.style))||a.x.day-b.x.day||a.i-b.i)
 .slice(0,limit);
 const result:RoadmapDay[]=Array.from({length:days},(_,i)=>({day:i+1,title:days===1?'Interview day essentials':`Day ${i+1}`,focus:'Role-relevant preparation',items:[]}));
 // Spread the ranked topics over the schedule, keeping higher-priority topics on earlier days.
 ranked.forEach(({x,evidence},i)=>{
  const idx=Math.min(days-1,Math.floor(i*days/ranked.length));
  result[idx].items.push({id:uid(),title:x.title.slice(0,400),minutes:x.category==='behavioral'?20:x.category==='coding'?40:25,
   category:x.category,completed:false,origin:'suggested',reason:evidence.reason,
   evidenceType:evidence.evidenceType,evidenceUrl:evidence.evidenceUrl});
  if(result[idx].focus==='Role-relevant preparation')result[idx].focus=x.focus;
 });
 if(days>=3){const last=result[days-1];last.focus='Review, rehearse and focus on gaps';last.items.push({id:uid(),
  title:`Run a ${interviewStyle==='behavioral'?'behavioral':interviewStyle==='coding'?'practical':'role-aligned'} mock interview and revisit missed questions`,minutes:30,
  category:'review',completed:false,origin:'suggested',reason:'A timed rehearsal checks your readiness after targeted practice.',evidenceType:'role practice'});}
 if(days===1){result[0].focus='High-yield topics, quick practice, and a final rehearsal';result[0].items.push({id:uid(),
  title:'Rehearse your two strongest project stories and a short interview introduction',minutes:25,category:'behavioral',completed:false,origin:'suggested',
  reason:'A concise introduction and evidence-based stories help in most interview formats.',evidenceType:'role practice'});}
 const title=kind==='custom'?`My ${days}-day roadmap`:`${days}-day ${days===1?'cram':days===3?'sprint':days===7?'focused plan':'deep preparation'}`;
 return {id:roadmapKey(kind,days,interviewStyle),kind,totalDays:days,interviewStyle,title,days:result,updatedAt:new Date().toISOString(),
  source:roadmapEvidence(workspace).evidenceAvailable?'company-specific adaptation':'research-based adaptation'};
}
/** Append a personal topic to the selected day and tag it so AI updates preserve it. */
export function addRoadmapTopic(plan:Roadmap,day:number,title:string):Roadmap{
 const clean=title.trim().slice(0,400);if(!clean)return plan;
 return {...plan,updatedAt:new Date().toISOString(),days:plan.days.map(d=>d.day===day?{...d,items:[...d.items,
  {id:uid(),title:clean,minutes:25,category:'custom',completed:false,origin:'added',reason:'Added to your personal study plan.',evidenceType:'custom'}]}:d)};
}
/** Aggregate completion counts and estimated study time for the progress display. */
export function countRoadmap(plan:Roadmap){const items=plan.days.flatMap(d=>d.items);return {done:items.filter(t=>t.completed).length,total:items.length,minutes:items.reduce((n,i)=>n+i.minutes,0)};}
/** Merge revised suggestions by day while preserving personal topics and progress on matching suggestions. */
export function mergeRefinedDays(current:Roadmap,refined:{title:string;focus:string;tasks:string[]}[]):Roadmap{
 const days=current.days.map((d,i)=>{
  const next=refined[i];if(!next)return d;
  const oldMap=new Map(d.items.filter(x=>x.origin==='suggested').map(x=>[normalize(x.title),x]));
  // Reuse the previous ID and completion flag when a suggestion's normalized title matches.
  const items=next.tasks.slice(0,8).map(t=>{
   const prior=oldMap.get(normalize(t));return {...(prior||{id:uid(),minutes:25,category:categoryOf(t),completed:false,origin:'suggested' as const,
     reason:'AI-proposed topic for this employer and interview format; verify against the research briefing.',evidenceType:'role practice' as EvidenceType}),title:t.slice(0,400)};
  });
  const added=d.items.filter(x=>x.origin==='added');
  return {...d,title:next.title.slice(0,100),focus:next.focus.slice(0,250),items:[...items,...added]};
 });
 return {...current,days,source:'AI refined',updatedAt:new Date().toISOString()};
}
